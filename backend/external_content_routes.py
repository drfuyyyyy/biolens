import httpx
import feedparser
import re
from datetime import datetime, timedelta
from typing import Optional
from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from database import get_db
from models import ExternalReel

router = APIRouter(prefix="/external", tags=["external"])

# ── RSS Feeds podologie / pédicure ────────────────────────────────────────────

RSS_FEEDS = [
    {"url": "https://www.podologie.fr/feed/",                  "source": "Podologie.fr",     "emoji": "🦶"},
    {"url": "https://www.pedicure-podologue.fr/feed/",         "source": "Pédicure-Podologue","emoji": "🩺"},
    {"url": "https://www.ameli.fr/assure/rss/actualites.xml",  "source": "Ameli",             "emoji": "🏥"},
    {"url": "https://sante.lefigaro.fr/rss/",                  "source": "Santé Le Figaro",   "emoji": "📰"},
    {"url": "https://www.egora.fr/rss.xml",                    "source": "Egora",             "emoji": "⚕️"},
]

_news_cache: dict = {"data": [], "fetched_at": None}
CACHE_TTL = timedelta(hours=1)


def _fetch_news() -> list:
    global _news_cache
    now = datetime.utcnow()
    if _news_cache["fetched_at"] and (now - _news_cache["fetched_at"]) < CACHE_TTL:
        return _news_cache["data"]

    articles = []
    for feed_info in RSS_FEEDS:
        try:
            feed = feedparser.parse(feed_info["url"])
            for entry in feed.entries[:8]:
                image = None
                if hasattr(entry, "media_thumbnail") and entry.media_thumbnail:
                    image = entry.media_thumbnail[0].get("url")
                elif hasattr(entry, "media_content") and entry.media_content:
                    image = entry.media_content[0].get("url")
                elif hasattr(entry, "enclosures") and entry.enclosures:
                    image = entry.enclosures[0].get("href")

                published = ""
                if hasattr(entry, "published_parsed") and entry.published_parsed:
                    try:
                        published = datetime(*entry.published_parsed[:6]).isoformat()
                    except Exception:
                        pass

                # Nettoie le résumé HTML
                summary = re.sub(r"<[^>]+>", "", getattr(entry, "summary", ""))[:280]

                articles.append({
                    "id": entry.get("id", entry.get("link", "")),
                    "title": entry.get("title", ""),
                    "summary": summary,
                    "url": entry.get("link", ""),
                    "image": image,
                    "source": feed_info["source"],
                    "emoji": feed_info["emoji"],
                    "published": published,
                })
        except Exception:
            continue

    articles.sort(key=lambda a: a["published"], reverse=True)
    _news_cache = {"data": articles, "fetched_at": now}
    return articles


@router.get("/news")
def get_news():
    return _fetch_news()


@router.post("/news/refresh")
def refresh_news():
    _news_cache["fetched_at"] = None
    return {"articles": len(_fetch_news())}


# ── oEmbed Reels (YouTube + TikTok) ──────────────────────────────────────────

def _detect_platform(url: str) -> str:
    if "youtube.com" in url or "youtu.be" in url:
        return "youtube"
    if "tiktok.com" in url:
        return "tiktok"
    return "unknown"


def _fetch_oembed(url: str, platform: str) -> dict:
    endpoints = {
        "youtube": f"https://www.youtube.com/oembed?url={url}&format=json",
        "tiktok": f"https://www.tiktok.com/oembed?url={url}",
    }
    endpoint = endpoints.get(platform)
    if not endpoint:
        raise HTTPException(status_code=400, detail="Plateforme non supportée (YouTube ou TikTok uniquement)")
    try:
        with httpx.Client(timeout=8, follow_redirects=True) as client:
            res = client.get(endpoint, headers={"User-Agent": "Mozilla/5.0"})
            res.raise_for_status()
            return res.json()
    except httpx.HTTPStatusError:
        raise HTTPException(status_code=400, detail="URL invalide ou vidéo introuvable")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Impossible de récupérer la vidéo : {e}")


class AddReelBody(BaseModel):
    url: str


@router.get("/reels")
def list_reels(db: Session = Depends(get_db)):
    reels = db.query(ExternalReel).order_by(ExternalReel.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "url": r.url,
            "platform": r.platform,
            "title": r.title,
            "thumbnail": r.thumbnail,
            "author": r.author,
            "embed_html": r.embed_html,
            "created_at": r.created_at.isoformat(),
        }
        for r in reels
    ]


@router.post("/reels")
def add_reel(body: AddReelBody, db: Session = Depends(get_db)):
    url = body.url.strip()
    platform = _detect_platform(url)
    if platform == "unknown":
        raise HTTPException(status_code=400, detail="Seuls YouTube et TikTok sont supportés")

    existing = db.query(ExternalReel).filter(ExternalReel.url == url).first()
    if existing:
        raise HTTPException(status_code=409, detail="Cette vidéo est déjà ajoutée")

    data = _fetch_oembed(url, platform)

    reel = ExternalReel(
        url=url,
        platform=platform,
        title=data.get("title", ""),
        thumbnail=data.get("thumbnail_url"),
        author=data.get("author_name"),
        embed_html=data.get("html"),
        created_at=datetime.utcnow(),
    )
    db.add(reel)
    db.commit()
    db.refresh(reel)
    return {
        "id": reel.id,
        "platform": platform,
        "title": reel.title,
        "thumbnail": reel.thumbnail,
        "author": reel.author,
        "embed_html": reel.embed_html,
        "created_at": reel.created_at.isoformat(),
    }


@router.delete("/reels/{reel_id}")
def delete_reel(reel_id: int, db: Session = Depends(get_db)):
    reel = db.query(ExternalReel).filter(ExternalReel.id == reel_id).first()
    if not reel:
        raise HTTPException(status_code=404)
    db.delete(reel)
    db.commit()
    return {"ok": True}
