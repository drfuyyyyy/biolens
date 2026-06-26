import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { usePost } from "@/hooks/useForum";
import { CATEGORIES } from "./index";
import { API_BASE } from "@/lib/api";

const AUTHOR_KEY = "forum_author";

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h}h`;
  return `il y a ${Math.floor(h / 24)}j`;
}

function Avatar({ name }: { name: string }) {
  const initials = name.slice(0, 2).toUpperCase();
  const hue = name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360;
  return (
    <div style={{ background: `hsl(${hue},55%,38%)` }}
      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">
      {initials}
    </div>
  );
}

export default function PostDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const postId = parseInt(id ?? "0");
  const { post, loading, addReply, likePost, likeReply } = usePost(postId);
  const [author] = useState(() => localStorage.getItem(AUTHOR_KEY) ?? "Anonyme");
  const [reply, setReply] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const catMeta = CATEGORIES.find(c => c.id === post?.category) ?? CATEGORIES[0];

  const submitReply = async () => {
    if (!reply.trim()) return;
    setSubmitting(true);
    try { await addReply(author, reply); setReply(""); }
    finally { setSubmitting(false); }
  };

  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
      <div className="space-y-3 w-full max-w-xl px-4">
        {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-20 bg-white/5 rounded-2xl animate-pulse" />)}
      </div>
    </div>
  );

  if (!post) return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center text-white/40">Post introuvable</div>
  );

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white pb-32">
      <div className="max-w-xl mx-auto px-4 pt-14 space-y-5">

        {/* Retour */}
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-white/40 hover:text-white/70 transition-colors text-sm">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
          Forum
        </button>

        {/* Post */}
        <div className="bg-white/5 border border-white/8 rounded-2xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <Avatar name={post.author} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">{post.author}</span>
                <span className="text-xs text-white/30">{timeAgo(post.created_at)}</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-medium ml-auto" style={{ background: `${catMeta.color}18`, color: catMeta.color }}>
                  {catMeta.emoji} {catMeta.label}
                </span>
              </div>
            </div>
          </div>

          <h1 className="text-xl font-bold leading-snug">{post.title}</h1>
          <p className="text-white/75 text-sm leading-relaxed whitespace-pre-wrap">{post.content}</p>

          {post.image_url && (
            <img src={`${API_BASE}${post.image_url}`} alt="" className="w-full rounded-xl max-h-64 object-cover" />
          )}

          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {post.tags.map(t => (
                <span key={t} className="text-xs text-white/40 bg-white/5 px-2 py-0.5 rounded-full">#{t}</span>
              ))}
            </div>
          )}

          {/* Actions post */}
          <div className="flex items-center gap-4 pt-1 border-t border-white/6">
            <button onClick={() => likePost(author)}
              className="flex items-center gap-1.5 text-sm text-white/40 hover:text-red-400 transition-colors">
              ❤️ <span>{post.likes_count}</span>
            </button>
            <span className="text-sm text-white/30">💬 {post.replies_count} réponse{post.replies_count !== 1 ? "s" : ""}</span>
          </div>
        </div>

        {/* Réponses */}
        {(post.replies ?? []).length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-medium text-white/40 uppercase tracking-wider px-1">Réponses</p>
            {(post.replies ?? []).map(r => (
              <div key={r.id} className="bg-white/4 border border-white/6 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Avatar name={r.author} />
                  <span className="font-semibold text-sm">{r.author}</span>
                  <span className="text-xs text-white/30 ml-auto">{timeAgo(r.created_at)}</span>
                </div>
                <p className="text-white/70 text-sm leading-relaxed whitespace-pre-wrap pl-10">{r.content}</p>
                <div className="pl-10">
                  <button onClick={() => likeReply(r.id, author)}
                    className="flex items-center gap-1 text-xs text-white/35 hover:text-red-400 transition-colors">
                    ❤️ {r.likes_count}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Zone de réponse */}
        <div className="bg-white/5 border border-white/8 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-medium text-white/50">Répondre en tant que <span className="text-indigo-400">{author}</span></p>
          <textarea
            value={reply}
            onChange={e => setReply(e.target.value)}
            rows={3}
            placeholder="Écris ta réponse..."
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 resize-none"
          />
          <button
            onClick={submitReply}
            disabled={submitting || !reply.trim()}
            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? "Envoi..." : "Répondre"}
          </button>
        </div>

      </div>
    </div>
  );
}
