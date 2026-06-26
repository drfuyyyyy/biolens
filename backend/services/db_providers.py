from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Optional

import models
from database import SessionLocal
from services.sms_messages import sms_history_store
from services.sms_templates import PatientContext


TEL_CABINET_DEFAULT = "03 27 XX XX XX"


def _patient_phone(patient: models.Patient) -> str:
    return (patient.telephone or patient.tel or "").strip()


def _patient_name(patient: models.Patient) -> str:
    return f"{patient.nom} {patient.prenom or ''}".strip()


def _cabinet_for_patient(patient: models.Patient) -> str:
    ville = (patient.ville or "").strip()
    return ville or "cabinet"


def _rdv_datetime(soin: models.Soin | None) -> Optional[datetime]:
    if soin is None or soin.session is None:
        return None
    hour = time(9, 0)
    if soin.periode == "apres_midi":
        hour = time(14, 0)
    if soin.heure:
        try:
            parsed = datetime.strptime(soin.heure, "%H:%M").time()
            hour = parsed
        except ValueError:
            pass
    return datetime.combine(soin.session.date, hour)


async def get_patient_by_id(patient_id: int) -> Optional[dict]:
    db = SessionLocal()
    try:
        patient = db.get(models.Patient, patient_id)
        if not patient or not patient.actif:
            return None
        return {
            "id": patient.id,
            "nom": patient.nom,
            "prenom": patient.prenom,
            "nom_complet": _patient_name(patient),
            "telephone": _patient_phone(patient),
            "diabetique": bool(patient.diabetique),
        }
    finally:
        db.close()


async def get_patient_context(patient_id: int) -> Optional[PatientContext]:
    db = SessionLocal()
    try:
        patient = db.get(models.Patient, patient_id)
        if not patient or not patient.actif:
            return None

        today = date.today()
        next_soin = (
            db.query(models.Soin)
            .join(models.Session)
            .filter(
                models.Soin.patient_id == patient_id,
                models.Session.date >= today,
                models.Soin.statut != "annule",
                models.Soin.statut != "absent",
            )
            .order_by(models.Session.date.asc(), models.Soin.periode.asc(), models.Soin.heure.asc())
            .first()
        )
        unpaid_soins = (
            db.query(models.Soin)
            .filter(
                models.Soin.patient_id == patient_id,
                models.Soin.statut == "fait",
                models.Soin.paye.is_(False),
            )
            .all()
        )
        total_impaye = round(sum(soin.montant for soin in unpaid_soins), 2)
        nb_soins = db.query(models.Soin).filter(models.Soin.patient_id == patient_id).count()
        history = sms_history_store.entries_for_patient(patient_id)
        nb_relances = sum(1 for entry in history if "impaye" in str(entry.get("template", "")))

        return PatientContext(
            prenom=patient.prenom or patient.nom,
            telephone=_patient_phone(patient),
            est_diabetique=bool(patient.diabetique or patient.acte == "pod"),
            est_premier_rdv=nb_soins <= 1,
            montant_impaye=total_impaye if total_impaye > 0 else None,
            nb_relances_impaye=nb_relances,
            rdv_date=_rdv_datetime(next_soin),
            rdv_lieu=(next_soin.patient.lieu if next_soin else patient.lieu),
            rdv_cabinet=_cabinet_for_patient(patient),
            tel_cabinet=TEL_CABINET_DEFAULT,
            ordonnance_expire_dans_jours=None,
        )
    finally:
        db.close()


async def get_rdvs_demain() -> list[dict]:
    db = SessionLocal()
    try:
        tomorrow = date.today() + timedelta(days=1)
        soins = (
            db.query(models.Soin)
            .join(models.Session)
            .join(models.Patient)
            .filter(
                models.Session.date == tomorrow,
                models.Patient.actif.is_(True),
                models.Soin.statut != "annule",
                models.Soin.statut != "absent",
            )
            .order_by(models.Soin.periode.asc(), models.Soin.heure.asc(), models.Soin.ordre.asc())
            .all()
        )
        return [
            {
                "id": soin.id,
                "patient_id": soin.patient_id,
                "date": soin.session.date.isoformat(),
                "telephone": _patient_phone(soin.patient),
                "prenom": soin.patient.prenom,
            }
            for soin in soins
            if _patient_phone(soin.patient)
        ]
    finally:
        db.close()
