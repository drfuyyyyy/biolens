import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useForum } from "@/hooks/useForum";
import { CATEGORIES } from "./index";
import { API_BASE } from "@/lib/api";

const AUTHOR_KEY = "forum_author";
const API = API_BASE;

export default function NewPostPage() {
  const navigate = useNavigate();
  const { createPost } = useForum();
  const imgRef   = useRef<HTMLInputElement>(null);
  const vidRef   = useRef<HTMLInputElement>(null);

  const [author,  setAuthor]  = useState(() => localStorage.getItem(AUTHOR_KEY) ?? "");
  const [cat,     setCat]     = useState("discussion");
  const [title,   setTitle]   = useState("");
  const [content, setContent] = useState("");
  const [tags,    setTags]    = useState("");
  const [image,   setImage]   = useState<File | null>(null);
  const [video,   setVideo]   = useState<File | null>(null);
  const [imgPrev, setImgPrev] = useState<string | null>(null);
  const [vidPrev, setVidPrev] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState<string | null>(null);

  const isReel = cat === "reels" || !!video;

  const handleImage = (f: File) => { setImage(f); setImgPrev(URL.createObjectURL(f)); setVideo(null); setVidPrev(null); };
  const handleVideo = (f: File) => { setVideo(f); setVidPrev(URL.createObjectURL(f)); setImage(null); setImgPrev(null); };

  const submit = async () => {
    if (!title.trim() || !content.trim()) { setError("Titre et contenu requis"); return; }
    setLoading(true); setError(null);
    try {
      localStorage.setItem(AUTHOR_KEY, author);
      const post = await createPost({
        author: author || "Anonyme",
        category: isReel ? "reels" : cat,
        title, content, tags,
        image: image ?? undefined,
        video: video ?? undefined,
        is_reel: isReel,
      });
      navigate(`/forum/${post.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-[#0d0d1a] text-white pb-28">
      <div className="max-w-xl mx-auto px-4 pt-14 space-y-5">

        {/* Nav */}
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-white/40 hover:text-white/70 transition-colors">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 5l-7 7 7 7"/>
            </svg>
          </button>
          <h1 className="text-lg font-bold">{isReel ? "🎬 Nouveau Reel" : "Nouveau post"}</h1>
        </div>

        {error && <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-xl">{error}</div>}

        {/* Auteur */}
        <div>
          <label className="text-xs text-white/50 block mb-1.5">Ton nom</label>
          <input value={author} onChange={e => setAuthor(e.target.value)} placeholder="Anonyme"
            className="w-full bg-white/6 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500"/>
        </div>

        {/* Type de contenu */}
        <div>
          <label className="text-xs text-white/50 block mb-1.5">Type</label>
          <div className="flex gap-2">
            <button onClick={() => { setVideo(null); setVidPrev(null); }}
              className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all border ${!video && cat !== "reels" ? "bg-indigo-600/20 border-indigo-500/40 text-indigo-300" : "bg-white/5 border-white/10 text-white/40"}`}>
              📝 Post
            </button>
            <button onClick={() => { setCat("reels"); imgRef.current && (imgRef.current.value = ""); setImage(null); setImgPrev(null); vidRef.current?.click(); }}
              className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all border ${isReel ? "bg-pink-600/20 border-pink-500/40 text-pink-300" : "bg-white/5 border-white/10 text-white/40"}`}>
              🎬 Reel
            </button>
          </div>
        </div>

        {/* Catégorie (seulement pour les posts) */}
        {!isReel && (
          <div>
            <label className="text-xs text-white/50 block mb-1.5">Catégorie</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.filter(c => c.id !== "feed" && c.id !== "reels").map(c => (
                <button key={c.id} onClick={() => setCat(c.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all"
                  style={{
                    background: cat === c.id ? `${c.color}22` : "rgba(255,255,255,0.05)",
                    color: cat === c.id ? c.color : "rgba(255,255,255,0.4)",
                    border: `1px solid ${cat === c.id ? c.color + "44" : "transparent"}`,
                  }}>
                  {c.emoji} {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Titre */}
        <div>
          <label className="text-xs text-white/50 block mb-1.5">Titre *</label>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder={isReel ? "Titre du reel..." : "Sujet du post..."}
            className="w-full bg-white/6 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500"/>
        </div>

        {/* Contenu */}
        <div>
          <label className="text-xs text-white/50 block mb-1.5">Description *</label>
          <textarea value={content} onChange={e => setContent(e.target.value)} rows={4}
            placeholder={isReel ? "Décris ton reel..." : "Ta question, astuce ou info..."}
            className="w-full bg-white/6 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 resize-none"/>
        </div>

        {/* Tags */}
        <div>
          <label className="text-xs text-white/50 block mb-1.5">Tags <span className="text-white/25">(séparés par virgule)</span></label>
          <input value={tags} onChange={e => setTags(e.target.value)} placeholder="podologie, semelle, technique..."
            className="w-full bg-white/6 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500"/>
        </div>

        {/* Médias */}
        <div>
          <label className="text-xs text-white/50 block mb-1.5">Média</label>
          <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleImage(e.target.files[0])}/>
          <input ref={vidRef} type="file" accept="video/*" className="hidden" onChange={e => e.target.files?.[0] && handleVideo(e.target.files[0])}/>

          {/* Préview image */}
          {imgPrev && (
            <div className="relative mb-2">
              <img src={imgPrev} className="w-full max-h-52 object-cover rounded-xl"/>
              <button onClick={() => { setImage(null); setImgPrev(null); }} className="absolute top-2 right-2 bg-black/60 rounded-full p-1.5">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="white" strokeWidth="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
          )}

          {/* Préview vidéo */}
          {vidPrev && (
            <div className="relative mb-2">
              <video src={vidPrev} className="w-full max-h-64 object-cover rounded-xl" controls/>
              <button onClick={() => { setVideo(null); setVidPrev(null); }} className="absolute top-2 right-2 bg-black/60 rounded-full p-1.5">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="white" strokeWidth="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
          )}

          {!imgPrev && !vidPrev && (
            <div className="flex gap-2">
              <button onClick={() => imgRef.current?.click()}
                className="flex-1 border-2 border-dashed border-white/10 hover:border-indigo-500/40 rounded-xl py-5 text-white/30 hover:text-white/50 text-sm transition-colors">
                🖼️ Photo
              </button>
              <button onClick={() => vidRef.current?.click()}
                className="flex-1 border-2 border-dashed border-white/10 hover:border-pink-500/40 rounded-xl py-5 text-white/30 hover:text-white/50 text-sm transition-colors">
                🎬 Vidéo
              </button>
            </div>
          )}
        </div>

        {/* Submit */}
        <button onClick={submit} disabled={loading || !title.trim() || !content.trim()}
          className="w-full py-3.5 rounded-xl font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: isReel ? "linear-gradient(135deg,#ec4899,#8b5cf6)" : "#4f46e5" }}>
          {loading ? "Publication..." : isReel ? "🎬 Publier le Reel" : "Publier"}
        </button>
      </div>
    </div>
  );
}
