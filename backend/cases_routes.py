"""
Cas cliniques — « Cas du Jour » (diagnostic à l'aveugle) + Lattice (graphe de cas reliés).
"""
import os
import json
import uuid
import shutil
from datetime import datetime
from typing import Optional, List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session as DbSession

import models
from database import get_db

router = APIRouter(prefix="/api/cases", tags=["Cas cliniques"])

CASES_DIR = os.path.join(os.path.dirname(__file__), "uploads", "cases")
os.makedirs(CASES_DIR, exist_ok=True)


# ─── Schémas ──────────────────────────────────────────────────────────────────

class CaseCreate(BaseModel):
    author: str = "Anonyme"
    title: str
    prompt: str
    options: List[str]
    correctIndex: int
    explanation: Optional[str] = None
    category: Optional[str] = None
    relatedIds: Optional[List[str]] = None


class VoteBody(BaseModel):
    author: str = "Anonyme"
    optionIndex: int


class LinkBody(BaseModel):
    targetId: str


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _safe_image(filename: str) -> str:
    safe = os.path.basename(filename)
    path = os.path.realpath(os.path.join(CASES_DIR, safe))
    if not path.startswith(os.path.realpath(CASES_DIR) + os.sep) or not os.path.exists(path):
        raise HTTPException(status_code=404)
    return path


def _serialize(c: models.ClinicalCase, db: DbSession, viewer: Optional[str]) -> dict:
    options = json.loads(c.options_json or "[]")
    votes = db.query(models.CaseVote).filter(models.CaseVote.case_id == c.id).all()
    counts = [0] * len(options)
    for v in votes:
        if 0 <= v.option_index < len(options):
            counts[v.option_index] += 1

    my_vote = None
    if viewer:
        mv = next((v for v in votes if v.author == viewer), None)
        my_vote = mv.option_index if mv else None

    # Le consensus + la bonne réponse ne sont révélés qu'après avoir voté (ou si on est l'auteur).
    revealed = my_vote is not None or (viewer is not None and viewer == c.author)

    return {
        "id": c.id,
        "author": c.author,
        "title": c.title,
        "prompt": c.prompt,
        "options": options,
        "category": c.category,
        "imageUrl": f"/api/cases/{c.id}/image" if c.image_path else None,
        "relatedIds": json.loads(c.related_json or "[]"),
        "totalVotes": len(votes),
        "myVote": my_vote,
        "revealed": revealed,
        "correctIndex": c.correct_index if revealed else None,
        "explanation": c.explanation if revealed else None,
        "counts": counts if revealed else None,
        "createdAt": c.created_at.isoformat() + "Z" if c.created_at else None,
    }


# ─── Routes ───────────────────────────────────────────────────────────────────

@router.post("")
def create_case(data: CaseCreate, db: DbSession = Depends(get_db)):
    if len(data.options) < 2:
        raise HTTPException(status_code=400, detail="Au moins 2 propositions sont requises")
    if not (0 <= data.correctIndex < len(data.options)):
        raise HTTPException(status_code=400, detail="Index de bonne réponse invalide")

    case_id = str(uuid.uuid4())
    case = models.ClinicalCase(
        id=case_id,
        author=(data.author or "Anonyme").strip() or "Anonyme",
        title=data.title.strip(),
        prompt=data.prompt.strip(),
        options_json=json.dumps(data.options),
        correct_index=data.correctIndex,
        explanation=(data.explanation or "").strip() or None,
        category=data.category,
        related_json=json.dumps(data.relatedIds or []),
        created_at=datetime.utcnow(),
    )
    db.add(case)
    db.commit()

    # Liens lattice bidirectionnels
    for target_id in (data.relatedIds or []):
        _link(db, case_id, target_id)

    from token_service import try_earn
    reward = try_earn(db, "case_post")

    return {"id": case_id, "biolEarned": reward["earned"]}


@router.post("/{case_id}/image")
async def upload_case_image(case_id: str, file: UploadFile = File(...), db: DbSession = Depends(get_db)):
    case = db.query(models.ClinicalCase).filter(models.ClinicalCase.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Cas introuvable")
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in (".jpg", ".jpeg", ".png", ".webp", ".heic"):
        raise HTTPException(status_code=400, detail="Format d'image non supporté")
    filename = f"{case_id}{ext}"
    path = os.path.join(CASES_DIR, filename)
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    case.image_path = path
    db.commit()
    return {"imageUrl": f"/api/cases/{case_id}/image"}


@router.get("/{case_id}/image")
def serve_case_image(case_id: str, db: DbSession = Depends(get_db)):
    from fastapi.responses import FileResponse
    case = db.query(models.ClinicalCase).filter(models.ClinicalCase.id == case_id).first()
    if not case or not case.image_path:
        raise HTTPException(status_code=404)
    return FileResponse(_safe_image(os.path.basename(case.image_path)))


@router.get("")
def list_cases(viewer: Optional[str] = None, db: DbSession = Depends(get_db)):
    cases = db.query(models.ClinicalCase).order_by(models.ClinicalCase.created_at.desc()).limit(100).all()
    return [_serialize(c, db, viewer) for c in cases]


@router.get("/{case_id}")
def get_case(case_id: str, viewer: Optional[str] = None, db: DbSession = Depends(get_db)):
    case = db.query(models.ClinicalCase).filter(models.ClinicalCase.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Cas introuvable")
    return _serialize(case, db, viewer)


@router.post("/{case_id}/vote")
def vote_case(case_id: str, body: VoteBody, db: DbSession = Depends(get_db)):
    case = db.query(models.ClinicalCase).filter(models.ClinicalCase.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Cas introuvable")
    options = json.loads(case.options_json or "[]")
    if not (0 <= body.optionIndex < len(options)):
        raise HTTPException(status_code=400, detail="Choix invalide")

    author = (body.author or "Anonyme").strip() or "Anonyme"
    existing = db.query(models.CaseVote).filter(
        models.CaseVote.case_id == case_id, models.CaseVote.author == author
    ).first()

    earned = 0
    if existing is None:
        db.add(models.CaseVote(
            id=str(uuid.uuid4()),
            case_id=case_id,
            author=author,
            option_index=body.optionIndex,
            created_at=datetime.utcnow(),
        ))
        db.commit()
        # Récompense BIOL uniquement au premier vote, et seulement si c'est juste.
        if body.optionIndex == case.correct_index:
            from token_service import try_earn
            earned = try_earn(db, "case_correct")["earned"]

    result = _serialize(case, db, author)
    result["isCorrect"] = body.optionIndex == case.correct_index
    result["biolEarned"] = earned
    return result


@router.post("/{case_id}/link")
def link_case(case_id: str, body: LinkBody, db: DbSession = Depends(get_db)):
    if case_id == body.targetId:
        raise HTTPException(status_code=400, detail="Un cas ne peut pas se lier à lui-même")
    _link(db, case_id, body.targetId)
    return {"ok": True}


@router.delete("/{case_id}")
def delete_case(case_id: str, db: DbSession = Depends(get_db)):
    case = db.query(models.ClinicalCase).filter(models.ClinicalCase.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Cas introuvable")
    db.query(models.CaseVote).filter(models.CaseVote.case_id == case_id).delete(synchronize_session=False)
    if case.image_path and os.path.exists(case.image_path):
        try:
            os.remove(case.image_path)
        except OSError:
            pass
    db.delete(case)
    db.commit()
    return {"ok": True}


def _link(db: DbSession, a_id: str, b_id: str):
    """Crée un lien lattice bidirectionnel entre deux cas (si les deux existent)."""
    a = db.query(models.ClinicalCase).filter(models.ClinicalCase.id == a_id).first()
    b = db.query(models.ClinicalCase).filter(models.ClinicalCase.id == b_id).first()
    if not a or not b:
        return
    for src, dst in ((a, b_id), (b, a_id)):
        rel = json.loads(src.related_json or "[]")
        if dst not in rel:
            rel.append(dst)
            src.related_json = json.dumps(rel)
    db.commit()
