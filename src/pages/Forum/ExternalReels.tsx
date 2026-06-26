import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { API_BASE } from "@/lib/api";

const API = API_BASE;

interface Reel {
  id: number;
  url: string;
  platform: "youtube" | "tiktok";
  title: string;
  thumbnail: string | null;
  author: string | null;
  embed_html: string | null;
  created_at: string;
}

function getYoutubeId(url: string) {
  return url.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/)?.[1] ?? null;
}
function getTiktokId(url: string) {
  return url.match(/video\/(\d+)/)?.[1] ?? null;
}

// ── Lecteur plein écran (modal) ───────────────────────────────────────────────

function VideoModal({ reel, onClose }: { reel: Reel; onClose: () => void }) {
  const isTiktok = reel.platform === "tiktok";
  const ytId = getYoutubeId(reel.url);
  const ttId = getTiktokId(reel.url);

  const src = isTiktok && ttId
    ? `https://www.tiktok.com/embed/v2/${ttId}`
    : ytId
    ? `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=0&rel=0&modestbranding=1`
    : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 200,
        background: "rgba(0,0,0,0.95)",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
      }}
    >
      {/* Bouton fermer */}
      <button
        onClick={onClose}
        style={{
          position: "absolute", top: 16, right: 16, zIndex: 10,
          width: 40, height: 40, borderRadius: "50%",
          background: "rgba(255,255,255,0.1)",
          backdropFilter: "blur(10px)",
          border: "1px solid rgba(255,255,255,0.15)",
          color: "white", fontSize: 18, cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >✕</button>

      {/* Iframe plein écran */}
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 350, damping: 28 }}
        onClick={e => e.stopPropagation()}
        style={{
          width: isTiktok ? "min(380px, 90vw)" : "min(720px, 95vw)",
          height: isTiktok ? "min(680px, 85vh)" : "min(405px, 55vw)",
          borderRadius: 20,
          overflow: "hidden",
          boxShadow: "0 24px 80px rgba(0,0,0,0.8)",
        }}
      >
        {src ? (
          <iframe
            src={src}
            style={{ width: "100%", height: "100%", border: "none", display: "block" }}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <div style={{ width: "100%", height: "100%", background: "#111", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,0.3)" }}>
            Vidéo indisponible
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

// ── Carte snap-scroll ─────────────────────────────────────────────────────────

function ReelCard({ reel, liked, onLike, onOpen }: {
  reel: Reel;
  liked: boolean;
  onLike: () => void;
  onOpen: () => void;
}) {
  const isTiktok = reel.platform === "tiktok";
  const ytId = getYoutubeId(reel.url);

  // Thumbnail HD
  const thumb = isTiktok
    ? reel.thumbnail
    : ytId ? `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg` : null;

  const platColor = isTiktok ? "#ff2d78" : "#ff0000";

  return (
    <div style={{
      height: "100%", width: "100%",
      position: "relative", background: "#000",
      cursor: "pointer",
    }} onClick={onOpen}>

      {/* Image de fond */}
      {thumb ? (
        <img
          src={thumb}
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      ) : (
        <div style={{
          width: "100%", height: "100%",
          background: "linear-gradient(135deg,#1a1a2e,#0d0d1a)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <span style={{ fontSize: 48, opacity: 0.3 }}>🎬</span>
        </div>
      )}

      {/* Dégradé */}
      <div style={{
        position: "absolute", inset: 0,
        background: "linear-gradient(transparent 35%, rgba(0,0,0,0.92) 100%)",
      }} />

      {/* Bouton PLAY central */}
      <div style={{
        position: "absolute", inset: 0,
        display: "flex", alignItems: "center", justifyContent: "center",
        pointerEvents: "none",
      }}>
        <motion.div
          whileHover={{ scale: 1.1 }}
          style={{
            width: 72, height: 72, borderRadius: "50%",
            background: "rgba(255,255,255,0.18)",
            backdropFilter: "blur(12px)",
            border: "2px solid rgba(255,255,255,0.35)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: `0 0 40px ${platColor}55, 0 4px 20px rgba(0,0,0,0.5)`,
          }}
        >
          <span style={{ fontSize: 28, marginLeft: 4 }}>▶</span>
        </motion.div>
      </div>

      {/* Badge plateforme en haut à gauche */}
      <div style={{
        position: "absolute", top: 16, left: 16,
        padding: "4px 10px", borderRadius: 20,
        background: isTiktok ? "rgba(255,45,120,0.85)" : "rgba(255,0,0,0.85)",
        backdropFilter: "blur(8px)",
        fontSize: 11, fontWeight: 700, color: "white",
        display: "flex", alignItems: "center", gap: 4,
      }}>
        {isTiktok ? "♪ TikTok" : "▶ YouTube"}
      </div>

      {/* Infos bas */}
      <div style={{
        position: "absolute", bottom: 0, left: 0, right: 0,
        padding: "16px 16px 24px",
        display: "flex", alignItems: "flex-end", gap: 12,
      }}>
        <div style={{ flex: 1 }}>
          {reel.author && (
            <p style={{ fontSize: 13, fontWeight: 700, color: "white", marginBottom: 4 }}>
              @{reel.author}
            </p>
          )}
          {reel.title && (
            <p style={{ fontSize: 12, color: "rgba(255,255,255,0.75)", lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              {reel.title}
            </p>
          )}
          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginTop: 4 }}>
            Appuie pour regarder
          </p>
        </div>

        {/* Bouton like */}
        <motion.button
          whileTap={{ scale: 0.75 }}
          onClick={e => { e.stopPropagation(); onLike(); }}
          style={{ background: "none", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: 0, flexShrink: 0 }}
        >
          <motion.span
            animate={liked ? { scale: [1, 1.5, 1] } : { scale: 1 }}
            transition={{ duration: 0.25 }}
            style={{ fontSize: 32, filter: liked ? "drop-shadow(0 0 10px #f43f5e)" : "none" }}
          >
            {liked ? "❤️" : "🤍"}
          </motion.span>
          <span style={{ fontSize: 11, color: "white", fontWeight: 600 }}>J'aime</span>
        </motion.button>
      </div>
    </div>
  );
}

// ── Modal ajout ───────────────────────────────────────────────────────────────

function AddModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { setTimeout(() => inputRef.current?.focus(), 150); }, []);

  const submit = async () => {
    if (!url.trim()) return;
    setLoading(true); setError(null);
    try {
      const res = await fetch(`${API}/external/reels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      onAdded(); onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally { setLoading(false); }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(12px)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}
    >
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        onClick={e => e.stopPropagation()}
        style={{
          width: "100%", maxWidth: 600,
          background: "rgba(16,16,26,0.98)",
          borderRadius: "28px 28px 0 0",
          border: "1px solid rgba(255,255,255,0.08)",
          padding: "12px 20px 48px",
          display: "flex", flexDirection: "column", gap: 14,
          boxShadow: "0 -24px 80px rgba(0,0,0,0.6)",
        }}
      >
        <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.12)", margin: "4px auto 6px" }} />
        <p style={{ fontSize: 18, fontWeight: 700, color: "white", textAlign: "center" }}>Ajouter une vidéo</p>
        <p style={{ fontSize: 12, color: "rgba(255,255,255,0.35)", textAlign: "center", marginTop: -8 }}>YouTube ou TikTok · podologie, pédicure...</p>

        <input
          ref={inputRef}
          value={url}
          onChange={e => setUrl(e.target.value)}
          onKeyDown={e => e.key === "Enter" && submit()}
          placeholder="Colle le lien ici..."
          style={{
            padding: "15px 16px", borderRadius: 16, fontSize: 14,
            background: "rgba(255,255,255,0.06)", border: "1.5px solid rgba(255,255,255,0.1)",
            color: "white", outline: "none", fontFamily: "inherit",
            width: "100%", boxSizing: "border-box",
          }}
          onFocus={e => { e.target.style.borderColor = "rgba(139,92,246,0.7)"; }}
          onBlur={e => { e.target.style.borderColor = "rgba(255,255,255,0.1)"; }}
        />

        {error && <p style={{ fontSize: 12, color: "#f87171", padding: "8px 12px", borderRadius: 10, background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}>⚠️ {error}</p>}

        <div style={{ display: "flex", gap: 10 }}>
          <motion.button whileTap={{ scale: 0.95 }} onClick={onClose}
            style={{ flex: 1, padding: "14px 0", borderRadius: 16, background: "rgba(255,255,255,0.06)", border: "none", color: "rgba(255,255,255,0.45)", fontSize: 15, cursor: "pointer", fontFamily: "inherit" }}>
            Annuler
          </motion.button>
          <motion.button whileTap={{ scale: 0.95 }} onClick={submit} disabled={loading || !url.trim()}
            style={{
              flex: 2.5, padding: "14px 0", borderRadius: 16, border: "none",
              background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
              color: "white", fontSize: 15, fontWeight: 700, cursor: "pointer",
              fontFamily: "inherit", opacity: loading || !url.trim() ? 0.5 : 1,
              boxShadow: "0 4px 20px rgba(99,102,241,0.4)",
            }}>
            {loading ? "⏳ Chargement..." : "✓ Ajouter"}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Composant principal ───────────────────────────────────────────────────────

export default function ExternalReels() {
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState<Set<number>>(new Set());
  const [showAdd, setShowAdd] = useState(false);
  const [openReel, setOpenReel] = useState<Reel | null>(null);

  const fetchReels = useCallback(async () => {
    try {
      const res = await fetch(`${API}/external/reels`);
      setReels(await res.json());
    } catch { /* offline */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchReels(); }, [fetchReels]);

  const toggleLike = (id: number) => setLiked(prev => {
    const n = new Set(prev);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  if (loading) return (
    <div style={{ height: "70vh", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,0.3)" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>🎬</div>
        <p>Chargement...</p>
      </div>
    </div>
  );

  return (
    <div style={{ position: "relative" }}>

      {reels.length === 0 ? (
        <div style={{ height: "70vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, color: "rgba(255,255,255,0.3)", textAlign: "center" }}>
          <span style={{ fontSize: 52 }}>🎬</span>
          <p style={{ fontSize: 16, fontWeight: 600 }}>Aucune vidéo</p>
          <p style={{ fontSize: 13 }}>Ajoute des vidéos depuis YouTube ou TikTok</p>
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => setShowAdd(true)}
            style={{ marginTop: 8, padding: "13px 28px", borderRadius: 16, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", color: "white", fontSize: 15, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 20px rgba(99,102,241,0.4)" }}
          >
            + Ajouter une vidéo
          </motion.button>
        </div>
      ) : (
        <>
          {/* Grille 2 colonnes sur desktop, 1 sur mobile */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
            gap: 12,
          }}>
            {reels.map((reel, i) => (
              <motion.div
                key={reel.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, type: "spring", stiffness: 380, damping: 28 }}
                style={{
                  height: reel.platform === "tiktok" ? 380 : 260,
                  borderRadius: 20,
                  overflow: "hidden",
                  boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
                }}
              >
                <ReelCard
                  reel={reel}
                  liked={liked.has(reel.id)}
                  onLike={() => toggleLike(reel.id)}
                  onOpen={() => setOpenReel(reel)}
                />
              </motion.div>
            ))}
          </div>

          {/* Bouton + flottant */}
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setShowAdd(true)}
            style={{
              position: "fixed", bottom: 100, right: 20, zIndex: 50,
              width: 54, height: 54, borderRadius: "50%",
              background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
              border: "none", cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 26, color: "white",
              boxShadow: "0 4px 24px rgba(99,102,241,0.55)",
            }}
          >+</motion.button>
        </>
      )}

      {/* Lecteur plein écran */}
      <AnimatePresence>
        {openReel && <VideoModal reel={openReel} onClose={() => setOpenReel(null)} />}
      </AnimatePresence>

      {/* Modal ajout */}
      <AnimatePresence>
        {showAdd && <AddModal onClose={() => setShowAdd(false)} onAdded={fetchReels} />}
      </AnimatePresence>
    </div>
  );
}
