import { useState, useEffect, useCallback } from "react";
import { API_BASE } from "@/lib/api";
import { notifyBiolEarned } from "@/lib/biol";

const API = `${API_BASE}/forum`;

// Extrait un message d'erreur lisible même si la réponse n'est pas du JSON.
async function errorDetail(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") return body.detail;
  } catch { /* corps non-JSON */ }
  return fallback;
}

export interface ForumPost {
  id: number;
  author: string;
  category: string;
  title: string;
  content: string;
  image_url: string | null;
  video_url: string | null;
  is_reel: boolean;
  tags: string[];
  likes_count: number;
  replies_count: number;
  pinned: boolean;
  created_at: string;
  replies?: ForumReply[];
}

export interface ForumReply {
  id: number;
  post_id: number;
  author: string;
  content: string;
  likes_count: number;
  created_at: string;
}

export function useForum(category?: string) {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (cat?: string, search?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (cat) params.set("category", cat);
      if (search) params.set("search", search);
      const res = await fetch(`${API}/posts?${params}`);
      setPosts(await res.json());
    } catch { /* offline */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(category); }, [category]);

  const createPost = useCallback(async (data: {
    author: string; category: string; title: string; content: string; tags: string;
    image?: File; video?: File; is_reel?: boolean;
  }) => {
    const res = await fetch(`${API}/posts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author: data.author, category: data.category, title: data.title, content: data.content, tags: data.tags, is_reel: data.is_reel ?? false }),
    });
    if (!res.ok) throw new Error(await errorDetail(res, "Impossible de publier le post"));
    const post: ForumPost & { biolEarned?: number } = await res.json();
    notifyBiolEarned(post.biolEarned, "Publication sur le forum");
    if (data.image) {
      const fd = new FormData(); fd.append("file", data.image);
      await fetch(`${API}/posts/${post.id}/image`, { method: "POST", body: fd });
    }
    if (data.video) {
      const fd = new FormData(); fd.append("file", data.video);
      await fetch(`${API}/posts/${post.id}/video`, { method: "POST", body: fd });
    }
    await refresh(category);
    return post;
  }, [category, refresh]);

  const deletePost = useCallback(async (id: number) => {
    await fetch(`${API}/posts/${id}`, { method: "DELETE" });
    await refresh(category);
  }, [category, refresh]);

  return { posts, loading, refresh, createPost, deletePost };
}

export function usePost(postId: number) {
  const [post, setPost] = useState<ForumPost | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`${API}/posts/${postId}`);
      setPost(await res.json());
    } catch { /* offline */ }
    finally { setLoading(false); }
  }, [postId]);

  useEffect(() => { refresh(); }, [refresh]);

  const addReply = useCallback(async (author: string, content: string) => {
    const res = await fetch(`${API}/posts/${postId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author, content }),
    });
    if (!res.ok) throw new Error(await errorDetail(res, "Impossible d'ajouter la réponse"));
    const reply: { biolEarned?: number } = await res.json();
    notifyBiolEarned(reply.biolEarned, "Réponse sur le forum");
    await refresh();
  }, [postId, refresh]);

  const likePost = useCallback(async (author: string) => {
    await fetch(`${API}/posts/${postId}/like`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author }),
    });
    await refresh();
  }, [postId, refresh]);

  const likeReply = useCallback(async (replyId: number, author: string) => {
    await fetch(`${API}/replies/${replyId}/like`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author }),
    });
    await refresh();
  }, [refresh]);

  return { post, loading, refresh, addReply, likePost, likeReply };
}
