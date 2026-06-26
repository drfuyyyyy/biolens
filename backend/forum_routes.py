import os
import uuid
import shutil
from datetime import datetime
from typing import Optional, List

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from pydantic import BaseModel

from database import get_db
from models import ForumPost, ForumReply, ForumLike

router = APIRouter(prefix="/forum", tags=["forum"])

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads", "forum")
os.makedirs(UPLOAD_DIR, exist_ok=True)

CATEGORIES = {"aide-faq", "astuces", "actus", "discussion", "reels"}
VIDEO_DIR = os.path.join(os.path.dirname(__file__), "uploads", "forum_videos")
os.makedirs(VIDEO_DIR, exist_ok=True)


def _safe_media_path(base_dir: str, filename: str) -> str:
    """Résout un fichier dans base_dir en bloquant le path traversal (../)."""
    safe_name = os.path.basename(filename)
    path = os.path.realpath(os.path.join(base_dir, safe_name))
    if not path.startswith(os.path.realpath(base_dir) + os.sep) or not os.path.exists(path):
        raise HTTPException(status_code=404)
    return path


# ── Schémas ───────────────────────────────────────────────────────────────────

class PostCreate(BaseModel):
    author: str
    category: str
    title: str
    content: str
    tags: str = ""
    is_reel: bool = False


class ReplyCreate(BaseModel):
    author: str
    content: str


def _serialize_post(p: ForumPost) -> dict:
    return {
        "id": p.id,
        "author": p.author,
        "category": p.category,
        "title": p.title,
        "content": p.content,
        "image_url": f"/forum/image/{os.path.basename(p.image_path)}" if p.image_path else None,
        "video_url": f"/forum/video/{os.path.basename(p.video_path)}" if p.video_path else None,
        "is_reel": p.is_reel,
        "tags": [t.strip() for t in p.tags.split(",") if t.strip()],
        "likes_count": p.likes_count,
        "replies_count": p.replies_count,
        "pinned": p.pinned,
        "created_at": p.created_at.isoformat(),
    }


def _serialize_reply(r: ForumReply) -> dict:
    return {
        "id": r.id,
        "post_id": r.post_id,
        "author": r.author,
        "content": r.content,
        "likes_count": r.likes_count,
        "created_at": r.created_at.isoformat(),
    }


# ── Posts ─────────────────────────────────────────────────────────────────────

@router.get("/posts")
def list_posts(
    category: Optional[str] = None,
    search: Optional[str] = None,
    tag: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(ForumPost)
    if category and category in CATEGORIES:
        q = q.filter(ForumPost.category == category)
    if search:
        like = f"%{search}%"
        q = q.filter((ForumPost.title.ilike(like)) | (ForumPost.content.ilike(like)))
    if tag:
        q = q.filter(ForumPost.tags.ilike(f"%{tag}%"))
    posts = q.order_by(ForumPost.pinned.desc(), ForumPost.created_at.desc()).limit(100).all()
    return [_serialize_post(p) for p in posts]


@router.get("/posts/{post_id}")
def get_post(post_id: int, db: Session = Depends(get_db)):
    post = db.query(ForumPost).filter(ForumPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post introuvable")
    result = _serialize_post(post)
    result["replies"] = [_serialize_reply(r) for r in post.replies]
    return result


@router.post("/posts")
def create_post(body: PostCreate, db: Session = Depends(get_db)):
    if body.category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Catégorie invalide")
    post = ForumPost(
        author=body.author.strip() or "Anonyme",
        category=body.category,
        title=body.title.strip(),
        content=body.content.strip(),
        tags=body.tags,
        is_reel=body.is_reel,
        created_at=datetime.utcnow(),
    )
    db.add(post)
    db.commit()
    db.refresh(post)

    from token_service import try_earn
    reward = try_earn(db, "forum_post")

    result = _serialize_post(post)
    result["biolEarned"] = reward["earned"]
    return result


@router.post("/posts/{post_id}/image")
async def upload_post_image(post_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    post = db.query(ForumPost).filter(ForumPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post introuvable")
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
        raise HTTPException(status_code=400, detail="Format d'image non supporté")
    filename = f"{post_id}_{uuid.uuid4().hex[:8]}{ext}"
    path = os.path.join(UPLOAD_DIR, filename)
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    post.image_path = path
    db.commit()
    return {"image_url": f"/forum/image/{filename}"}


@router.post("/posts/{post_id}/video")
async def upload_post_video(post_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    post = db.query(ForumPost).filter(ForumPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post introuvable")
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in (".mp4", ".mov", ".webm", ".m4v"):
        raise HTTPException(status_code=400, detail="Format vidéo non supporté (mp4, mov, webm)")
    filename = f"{post_id}_{uuid.uuid4().hex[:8]}{ext}"
    path = os.path.join(VIDEO_DIR, filename)
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    post.video_path = path
    post.is_reel = True
    db.commit()
    return {"video_url": f"/forum/video/{filename}"}


@router.get("/video/{filename}")
def serve_video(filename: str):
    from fastapi.responses import FileResponse
    path = _safe_media_path(VIDEO_DIR, filename)
    return FileResponse(path, media_type="video/mp4")


@router.get("/reels")
def list_reels(db: Session = Depends(get_db)):
    posts = db.query(ForumPost).filter(ForumPost.is_reel == True).order_by(ForumPost.created_at.desc()).limit(50).all()
    return [_serialize_post(p) for p in posts]


@router.get("/image/{filename}")
def serve_image(filename: str):
    from fastapi.responses import FileResponse
    path = _safe_media_path(UPLOAD_DIR, filename)
    return FileResponse(path)


@router.delete("/posts/{post_id}")
def delete_post(post_id: int, db: Session = Depends(get_db)):
    post = db.query(ForumPost).filter(ForumPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404)

    # Likes des réponses + du post (pas de cascade DB sur ForumLike → on nettoie ici).
    reply_ids = [r.id for r in post.replies]
    if reply_ids:
        db.query(ForumLike).filter(ForumLike.reply_id.in_(reply_ids)).delete(synchronize_session=False)
    db.query(ForumLike).filter(ForumLike.post_id == post_id).delete(synchronize_session=False)

    # Fichiers média (image ET vidéo).
    for media in (post.image_path, post.video_path):
        if media and os.path.exists(media):
            try:
                os.remove(media)
            except OSError:
                pass

    db.delete(post)  # les réponses sont supprimées par cascade
    db.commit()
    return {"ok": True}


# ── Replies ───────────────────────────────────────────────────────────────────

@router.post("/posts/{post_id}/replies")
def create_reply(post_id: int, body: ReplyCreate, db: Session = Depends(get_db)):
    post = db.query(ForumPost).filter(ForumPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post introuvable")
    reply = ForumReply(
        post_id=post_id,
        author=body.author.strip() or "Anonyme",
        content=body.content.strip(),
        created_at=datetime.utcnow(),
    )
    db.add(reply)
    post.replies_count += 1
    db.commit()
    db.refresh(reply)

    from token_service import try_earn
    reward = try_earn(db, "forum_reply")

    result = _serialize_reply(reply)
    result["biolEarned"] = reward["earned"]
    return result


@router.delete("/replies/{reply_id}")
def delete_reply(reply_id: int, db: Session = Depends(get_db)):
    reply = db.query(ForumReply).filter(ForumReply.id == reply_id).first()
    if not reply:
        raise HTTPException(status_code=404)
    post = db.query(ForumPost).filter(ForumPost.id == reply.post_id).first()
    if post:
        post.replies_count = max(0, post.replies_count - 1)
    db.query(ForumLike).filter(ForumLike.reply_id == reply_id).delete(synchronize_session=False)
    db.delete(reply)
    db.commit()
    return {"ok": True}


# ── Likes ─────────────────────────────────────────────────────────────────────

class LikeBody(BaseModel):
    author: str


@router.post("/posts/{post_id}/like")
def like_post(post_id: int, body: LikeBody, db: Session = Depends(get_db)):
    post = db.query(ForumPost).filter(ForumPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404)
    existing = db.query(ForumLike).filter(
        ForumLike.author == body.author, ForumLike.post_id == post_id
    ).first()
    if existing:
        db.delete(existing)
        post.likes_count = max(0, post.likes_count - 1)
        liked = False
    else:
        db.add(ForumLike(author=body.author, post_id=post_id))
        post.likes_count += 1
        liked = True
    db.commit()
    return {"liked": liked, "likes_count": post.likes_count}


@router.post("/replies/{reply_id}/like")
def like_reply(reply_id: int, body: LikeBody, db: Session = Depends(get_db)):
    reply = db.query(ForumReply).filter(ForumReply.id == reply_id).first()
    if not reply:
        raise HTTPException(status_code=404)
    existing = db.query(ForumLike).filter(
        ForumLike.author == body.author, ForumLike.reply_id == reply_id
    ).first()
    if existing:
        db.delete(existing)
        reply.likes_count = max(0, reply.likes_count - 1)
        liked = False
    else:
        db.add(ForumLike(author=body.author, reply_id=reply_id))
        reply.likes_count += 1
        liked = True
    db.commit()
    return {"liked": liked, "likes_count": reply.likes_count}
