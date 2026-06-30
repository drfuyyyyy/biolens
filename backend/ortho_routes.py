"""Atelier orthèses BioLens v2 — dossiers patients + conception (stockage SQLite).

Remplace le stockage localStorage du frontend par une persistance serveur
(robuste, sauvegardable, sans quota). Toute lecture/écriture d'un dossier patient
est journalisée dans l'``AuditLog`` (traçabilité RGPD), comme les autres dossiers.

Les UUID sont générés côté frontend : les écritures sont **idempotentes** (upsert)
pour tolérer la synchro optimiste (create immédiat puis updates rapprochés).
"""

import json
import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session as DbSession

import models
from database import get_db

router = APIRouter(prefix="/api/ortho", tags=["Orthèses v2"])


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _parse_dt(value, default=None) -> datetime:
    if not value:
        return default or datetime.utcnow()
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00")).replace(tzinfo=None)
    except (ValueError, TypeError):
        return default or datetime.utcnow()


def _patient_out(p: models.OrthoPatient) -> dict:
    return {
        "id": p.id,
        "nom": p.nom,
        "prenom": p.prenom,
        "age": p.age,
        "telephone": p.telephone,
        "pointure": p.pointure,
        "poids": p.poids,
        "taille": p.taille,
        "activite": p.activite,
        "dateCreation": p.date_creation.isoformat() + "Z",
    }


def _patient_label(p: models.OrthoPatient) -> str:
    if p.nom or p.prenom:
        return f"{(p.prenom or '')[:1]}. {(p.nom or '')[:1]}.".strip()
    return "—"


def _log(db: DbSession, action_type: str, entity_id: str, entity_label: str):
    """Journalise un accès dossier (best-effort, ne bloque jamais la requête)."""
    try:
        db.add(models.AuditLog(
            id=str(uuid.uuid4()),
            timestamp=datetime.utcnow(),
            user_id="user_local",
            user_name="Praticien",
            action_type=action_type,
            entity_type="ortho_patient",
            entity_id=entity_id,
            entity_label=entity_label,
            machine_id="mac_local",
            metadata_json="{}",
        ))
        db.commit()
    except Exception:
        db.rollback()


# ─── Schémas ──────────────────────────────────────────────────────────────────

class PatientIn(BaseModel):
    id: str
    nom: str = ""
    prenom: str = ""
    age: Optional[int] = None
    telephone: str = ""
    pointure: Optional[int] = None
    poids: Optional[int] = None
    taille: Optional[int] = None
    activite: Optional[str] = None
    dateCreation: Optional[str] = None


class ConsultationIn(BaseModel):
    id: str
    patientId: str
    date: Optional[str] = None
    payload: dict  # consultation complète (bilan, semelles, empreinte, workflow)


# ─── Patients ─────────────────────────────────────────────────────────────────

@router.get("/patients")
def list_patients(db: DbSession = Depends(get_db)):
    patients = (
        db.query(models.OrthoPatient)
        .filter(models.OrthoPatient.actif == True)  # noqa: E712
        .order_by(models.OrthoPatient.updated_at.desc())
        .all()
    )
    return [_patient_out(p) for p in patients]


@router.post("/patients")
def upsert_patient(data: PatientIn, db: DbSession = Depends(get_db)):
    """Crée ou met à jour un patient (idempotent sur l'UUID)."""
    p = db.query(models.OrthoPatient).filter(models.OrthoPatient.id == data.id).first()
    created = p is None
    if created:
        p = models.OrthoPatient(id=data.id, date_creation=_parse_dt(data.dateCreation))
        db.add(p)
    p.nom = data.nom or ""
    p.prenom = data.prenom or ""
    p.age = data.age
    p.telephone = data.telephone or ""
    p.pointure = data.pointure
    p.poids = data.poids
    p.taille = data.taille
    p.activite = data.activite
    p.actif = True
    db.commit()
    db.refresh(p)
    if created:
        _log(db, "PATIENT_CREATE", p.id, _patient_label(p))
    return _patient_out(p)


@router.put("/patients/{patient_id}")
def update_patient(patient_id: str, data: PatientIn, db: DbSession = Depends(get_db)):
    data.id = patient_id
    return upsert_patient(data, db)


@router.delete("/patients/{patient_id}")
def delete_patient(patient_id: str, db: DbSession = Depends(get_db)):
    """Supprime le dossier ortho (consultations) d'un patient.

    L'identité patient est gérée côté Dossiers (localDb) : on supprime ici les
    consultations liées, et l'éventuel ancien OrthoPatient s'il existe encore.
    Idempotent (jamais de 404).
    """
    n = db.query(models.OrthoConsultation).filter(
        models.OrthoConsultation.patient_id == patient_id
    ).delete(synchronize_session=False)
    p = db.query(models.OrthoPatient).filter(models.OrthoPatient.id == patient_id).first()
    if p:
        db.delete(p)
    db.commit()
    _log(db, "PATIENT_DELETE", patient_id, "(dossier orthèse)")
    return {"ok": True, "consultations_supprimees": n}


# ─── Consultations ────────────────────────────────────────────────────────────

@router.get("/patients/{patient_id}/consultations")
def list_consultations(patient_id: str, db: DbSession = Depends(get_db)):
    rows = (
        db.query(models.OrthoConsultation)
        .filter(models.OrthoConsultation.patient_id == patient_id)
        .order_by(models.OrthoConsultation.date.desc())
        .all()
    )
    # Journalisation RGPD de l'accès au dossier (identité gérée côté Dossiers).
    p = db.query(models.OrthoPatient).filter(models.OrthoPatient.id == patient_id).first()
    _log(db, "PATIENT_VIEW", patient_id, _patient_label(p) if p else "(dossier orthèse)")
    return [json.loads(r.payload_json or "{}") for r in rows]


@router.post("/consultations")
def upsert_consultation(data: ConsultationIn, db: DbSession = Depends(get_db)):
    """Crée ou met à jour une consultation (idempotent sur l'UUID)."""
    row = db.query(models.OrthoConsultation).filter(models.OrthoConsultation.id == data.id).first()
    if row is None:
        row = models.OrthoConsultation(id=data.id, patient_id=data.patientId)
        db.add(row)
    row.patient_id = data.patientId
    row.date = _parse_dt(data.date)
    row.payload_json = json.dumps(data.payload, ensure_ascii=False)
    db.commit()
    return {"ok": True, "id": data.id}


@router.put("/consultations/{consultation_id}")
def update_consultation(consultation_id: str, data: ConsultationIn, db: DbSession = Depends(get_db)):
    data.id = consultation_id
    return upsert_consultation(data, db)


# ─── Devis / commandes de fabrication (pont monétaire) ───────────────────────

VALID_STATUTS = {"devis", "commande", "fabrication", "livre", "annule"}


def _order_out(o: models.FabricationOrder) -> dict:
    return {
        "id": o.id,
        "orthoPatientId": o.ortho_patient_id,
        "consultationId": o.consultation_id,
        "patientLabel": o.patient_label,
        "cote": o.cote,
        "modeFabrication": o.mode_fabrication,
        "statut": o.statut,
        "prix": o.prix,
        "coutMatiere": o.cout_matiere,
        "nbElements": o.nb_elements,
        "details": json.loads(o.details_json or "{}"),
        "note": o.note,
        "createdAt": o.created_at.isoformat() + "Z",
    }


class OrderIn(BaseModel):
    orthoPatientId: Optional[str] = None
    consultationId: Optional[str] = None
    patientLabel: str = ""
    cote: str = "paire"
    modeFabrication: str = "impression_3d"
    prix: float = 0.0
    coutMatiere: float = 0.0
    nbElements: int = 0
    details: dict = {}
    note: str = ""


class OrderUpdate(BaseModel):
    statut: Optional[str] = None
    prix: Optional[float] = None
    note: Optional[str] = None


@router.get("/orders")
def list_orders(db: DbSession = Depends(get_db)):
    rows = db.query(models.FabricationOrder).order_by(models.FabricationOrder.created_at.desc()).all()
    return [_order_out(o) for o in rows]


@router.post("/orders")
def create_order(data: OrderIn, db: DbSession = Depends(get_db)):
    o = models.FabricationOrder(
        id=str(uuid.uuid4()),
        ortho_patient_id=data.orthoPatientId,
        consultation_id=data.consultationId,
        patient_label=data.patientLabel,
        cote=data.cote,
        mode_fabrication=data.modeFabrication,
        statut="devis",
        prix=data.prix,
        cout_matiere=data.coutMatiere,
        nb_elements=data.nbElements,
        details_json=json.dumps(data.details, ensure_ascii=False),
        note=data.note,
    )
    db.add(o)
    db.commit()
    db.refresh(o)
    return _order_out(o)


@router.put("/orders/{order_id}")
def update_order(order_id: str, data: OrderUpdate, db: DbSession = Depends(get_db)):
    o = db.query(models.FabricationOrder).filter(models.FabricationOrder.id == order_id).first()
    if not o:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    if data.statut is not None:
        if data.statut not in VALID_STATUTS:
            raise HTTPException(status_code=400, detail="Statut invalide")
        o.statut = data.statut
    if data.prix is not None:
        o.prix = data.prix
    if data.note is not None:
        o.note = data.note
    db.commit()
    db.refresh(o)
    return _order_out(o)
