import json
import uuid
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session as DbSession

import models
from database import get_db

router = APIRouter(prefix="/api", tags=["RGPD / Audit"])

# Évite de relancer la purge (DELETE) à chaque consultation des logs.
_last_purge: Optional[datetime] = None


# ─── AUDIT LOG ────────────────────────────────────────────────────────────────

class AuditLogCreate(BaseModel):
    userId: str = "user_local"
    userName: str = "Praticien"
    actionType: str
    entityType: str
    entityId: str
    entityLabel: str = ""
    metadata: dict = {}


@router.post("/audit/logs")
def create_audit_log(data: AuditLogCreate, db: DbSession = Depends(get_db)):
    log = models.AuditLog(
        id=str(uuid.uuid4()),
        timestamp=datetime.utcnow(),
        user_id=data.userId,
        user_name=data.userName,
        action_type=data.actionType,
        entity_type=data.entityType,
        entity_id=data.entityId,
        entity_label=data.entityLabel,
        machine_id="mac_local",
        metadata_json=json.dumps(data.metadata),
    )
    db.add(log)
    db.commit()
    return {"id": log.id}


@router.get("/audit/logs")
def list_audit_logs(
    db: DbSession = Depends(get_db),
    action_type: Optional[str] = Query(None),
    entity_type: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
):
    # Purge automatique > 3 ans, au plus une fois par heure (et non à chaque GET).
    global _last_purge
    now = datetime.utcnow()
    if _last_purge is None or (now - _last_purge) > timedelta(hours=1):
        cutoff = now - timedelta(days=3 * 365)
        db.query(models.AuditLog).filter(models.AuditLog.timestamp < cutoff).delete()
        db.commit()
        _last_purge = now

    q = db.query(models.AuditLog)
    if action_type:
        q = q.filter(models.AuditLog.action_type == action_type)
    if entity_type:
        q = q.filter(models.AuditLog.entity_type == entity_type)
    if date_from:
        q = q.filter(models.AuditLog.timestamp >= datetime.fromisoformat(date_from))
    if date_to:
        q = q.filter(models.AuditLog.timestamp <= datetime.fromisoformat(date_to + "T23:59:59"))
    if search:
        q = q.filter(models.AuditLog.entity_label.ilike(f"%{search}%"))

    total = q.count()
    logs = q.order_by(models.AuditLog.timestamp.desc()).offset((page - 1) * page_size).limit(page_size).all()

    return {
        "total": total,
        "page": page,
        "pageSize": page_size,
        "items": [
            {
                "id": l.id,
                "timestamp": l.timestamp.isoformat() + "Z",
                "userId": l.user_id,
                "userName": l.user_name,
                "actionType": l.action_type,
                "entityType": l.entity_type,
                "entityId": l.entity_id,
                "entityLabel": l.entity_label,
                "machineId": l.machine_id,
            }
            for l in logs
        ],
    }


# ─── REGISTRE DES TRAITEMENTS ────────────────────────────────────────────────

@router.get("/registry")
def list_registry(db: DbSession = Depends(get_db)):
    items = db.query(models.ProcessingRegistry).all()
    if not items:
        _seed_registry(db)
        items = db.query(models.ProcessingRegistry).all()
    return [
        {
            "id": r.id,
            "finalite": r.finalite,
            "donnees": r.donnees,
            "personnesConcernees": r.personnes_concernees,
            "destinataires": r.destinataires,
            "conservation": r.conservation,
            "securite": r.securite,
        }
        for r in items
    ]


class RegistryUpdate(BaseModel):
    finalite: Optional[str] = None
    donnees: Optional[str] = None
    personnesConcernees: Optional[str] = None
    destinataires: Optional[str] = None
    conservation: Optional[str] = None
    securite: Optional[str] = None


@router.put("/registry/{item_id}")
def update_registry(item_id: int, data: RegistryUpdate, db: DbSession = Depends(get_db)):
    item = db.query(models.ProcessingRegistry).filter(models.ProcessingRegistry.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Entrée introuvable")
    if data.finalite is not None:
        item.finalite = data.finalite
    if data.donnees is not None:
        item.donnees = data.donnees
    if data.personnesConcernees is not None:
        item.personnes_concernees = data.personnesConcernees
    if data.destinataires is not None:
        item.destinataires = data.destinataires
    if data.conservation is not None:
        item.conservation = data.conservation
    if data.securite is not None:
        item.securite = data.securite
    db.commit()
    return {"ok": True}


# ─── DROITS PATIENTS ─────────────────────────────────────────────────────────

@router.post("/gdpr/export/{patient_id}")
def export_patient(patient_id: int, db: DbSession = Depends(get_db)):
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient introuvable")

    soins = db.query(models.Soin).filter(models.Soin.patient_id == patient_id).all()

    # Log
    _log(db, "PATIENT_EXPORT", "patient", str(patient_id), _patient_label(patient))

    return {
        "patient": {
            "id": patient.id,
            "nom": patient.nom,
            "prenom": patient.prenom,
            "dateNaissance": str(patient.date_naissance) if patient.date_naissance else None,
            "tel": patient.tel,
            "adresse": patient.adresse,
            "email": patient.email,
        },
        "soins": [
            {
                "id": s.id,
                "date": str(s.session.date) if s.session else None,
                "acte": s.code_acte,
                "montant": s.montant_total,
                "statut": s.statut,
            }
            for s in soins
        ],
        "exportedAt": datetime.utcnow().isoformat() + "Z",
    }


@router.post("/gdpr/anonymize/{patient_id}")
def anonymize_patient(patient_id: int, db: DbSession = Depends(get_db)):
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient introuvable")

    label = _patient_label(patient)
    patient.nom = "ANONYMISÉ"
    patient.prenom = ""
    patient.tel = ""
    patient.telephone = ""
    patient.email = None
    patient.adresse = ""
    patient.nir = None
    db.commit()

    _log(db, "PATIENT_ANONYMIZE", "patient", str(patient_id), label)
    return {"ok": True}


@router.delete("/gdpr/patient/{patient_id}")
def delete_patient_gdpr(patient_id: int, db: DbSession = Depends(get_db)):
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient introuvable")

    soins = db.query(models.Soin).filter(models.Soin.patient_id == patient_id).all()
    if soins:
        raise HTTPException(
            status_code=409,
            detail="Ce patient a des soins enregistrés. Utilisez l'anonymisation à la place.",
        )

    label = _patient_label(patient)
    db.delete(patient)
    db.commit()
    _log(db, "PATIENT_DELETE", "patient", str(patient_id), label)
    return {"ok": True}


# ─── HELPERS ──────────────────────────────────────────────────────────────────

def _patient_label(patient) -> str:
    nom = patient.nom or ""
    prenom = patient.prenom or ""
    if nom.startswith("ANON") or nom == "ANONYMISÉ":
        return "Patient anonymisé"
    if nom:
        return f"{prenom[:1]}. {nom[:1]}." if prenom else f"{nom[:1]}."
    return "—"


def _log(db: DbSession, action_type: str, entity_type: str, entity_id: str, entity_label: str):
    try:
        log = models.AuditLog(
            id=str(uuid.uuid4()),
            timestamp=datetime.utcnow(),
            user_id="user_local",
            user_name="Praticien",
            action_type=action_type,
            entity_type=entity_type,
            entity_id=entity_id,
            entity_label=entity_label,
            machine_id="mac_local",
            metadata_json="{}",
        )
        db.add(log)
        db.commit()
    except Exception:
        pass


def _seed_registry(db: DbSession):
    entries = [
        {
            "finalite": "Gestion des dossiers patients",
            "donnees": "Identité, date de naissance, coordonnées, NIR, données de santé",
            "personnes_concernees": "Patients",
            "destinataires": "Aucun externe (sauf caisse AM sur FSE)",
            "conservation": "20 ans après le dernier soin (obligation médicale)",
            "securite": "Stockage local chiffré, accès par mot de passe",
        },
        {
            "finalite": "Facturation et comptabilité",
            "donnees": "Identité, actes réalisés, montants, mode de paiement",
            "personnes_concernees": "Patients",
            "destinataires": "Expert-comptable, URSSAF, CARPIMKO",
            "conservation": "10 ans après clôture comptable",
            "securite": "Stockage local chiffré, sauvegarde",
        },
        {
            "finalite": "Télétransmission FSE",
            "donnees": "NIR, actes CCAM/NGAP, droits AM",
            "personnes_concernees": "Patients assurés sociaux",
            "destinataires": "Caisse d'assurance maladie (via Santé Os / SESAM-Vitale)",
            "conservation": "5 ans (délai de prescription AM)",
            "securite": "Protocole sécurisé SESAM-Vitale, certificat CPS",
        },
        {
            "finalite": "Rappels de rendez-vous (SMS)",
            "donnees": "Prénom, numéro de téléphone, date/heure du RDV",
            "personnes_concernees": "Patients",
            "destinataires": "Prestataire SMS (envoi unique, non conservé)",
            "conservation": "Non conservé après envoi",
            "securite": "Transmission chiffrée HTTPS",
        },
    ]
    for e in entries:
        db.add(models.ProcessingRegistry(**e))
    db.commit()
