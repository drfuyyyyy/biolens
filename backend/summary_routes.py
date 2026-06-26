from datetime import date, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session as DbSession

import models
from database import get_db

router = APIRouter(prefix="/api", tags=["Summary"])


def _date_obj(date_str: str) -> date:
    try:
        return datetime.strptime(date_str, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Date invalide (format attendu : AAAA-MM-JJ)")


@router.get("/summary/{date_str}")
def get_daily_summary(date_str: str, db: DbSession = Depends(get_db)):
    target_date = _date_obj(date_str)

    session = db.query(models.Session).filter(models.Session.date == target_date).first()

    if not session:
        return {
            "date": date_str,
            "stats": {"patientsCount": 0, "actsCount": 0, "cashedAmount": 0.0, "pendingAmount": 0.0},
            "actionsToHandle": {
                "unpaidInvoices": [],
                "scannedPrescriptionsPending": [],
                "reportsToSend": [],
                "fseToTransmit": [],
                "actsWithoutAssessment": [],
            },
            "activity": [],
            "tomorrow": _build_tomorrow(target_date, db),
        }

    soins = session.soins

    patients_ids = set()
    acts_count = 0
    cashed = 0.0
    pending = 0.0
    activity = []
    unpaid = []
    fse_to_transmit = []

    for s in soins:
        if s.statut in ("fait",):
            patients_ids.add(s.patient_id)
            acts_count += 1

            montant = s.montant_total or s.montant or 0.0

            if s.paye:
                cashed += montant
            elif s.tiers_payant_am or s.tiers_payant_mutuelle:
                cashed += montant
            else:
                pending += montant

            # Impayés : non payé et plus de 7 jours
            if not s.paye and not s.tiers_payant_am and not s.tiers_payant_mutuelle:
                created = s.created_at if s.created_at else datetime.utcnow()
                age_days = (datetime.utcnow() - created).days if isinstance(created, datetime) else 0
                if age_days >= 1:
                    unpaid.append({
                        "patientId": str(s.patient_id),
                        "patientName": f"{s.patient.prenom} {s.patient.nom}".strip() if s.patient else "—",
                        "amount": montant,
                        "ageDays": age_days,
                        "soinId": s.id,
                    })

            # FSE non transmises
            if s.fse_generee and not s.fse_transmise:
                fse_to_transmit.append({
                    "patientId": str(s.patient_id),
                    "patientName": f"{s.patient.prenom} {s.patient.nom}".strip() if s.patient else "—",
                    "soinId": s.id,
                })

            heure = s.heure or "—"
            activity.append({
                "time": heure,
                "patientName": f"{s.patient.prenom} {s.patient.nom}".strip() if s.patient else "—",
                "actLabel": _acte_label(s.code_acte),
                "amount": montant,
                "paymentStatus": "paid" if s.paye else ("tp" if (s.tiers_payant_am or s.tiers_payant_mutuelle) else "pending"),
                "soinId": s.id,
            })

    activity.sort(key=lambda x: x["time"])

    # Ordonnances en attente (prescriptions non traitées)
    pending_prescriptions = []
    try:
        pres_list = db.query(models.Prescription).filter(
            models.Prescription.status == "pending_sort"
        ).all()
        for p in pres_list:
            pending_prescriptions.append({
                "prescriptionId": p.id,
                "patientName": f"{p.patient.prenom} {p.patient.nom}".strip() if p.patient else "Non rattaché",
            })
    except Exception:
        pass

    from token_service import earn, already_earned_today
    if not already_earned_today(db, "bilan_consulte"):
        earn(db, "bilan_consulte")

    return {
        "date": date_str,
        "stats": {
            "patientsCount": len(patients_ids),
            "actsCount": acts_count,
            "cashedAmount": round(cashed, 2),
            "pendingAmount": round(pending, 2),
        },
        "actionsToHandle": {
            "unpaidInvoices": unpaid,
            "scannedPrescriptionsPending": pending_prescriptions,
            "reportsToSend": [],
            "fseToTransmit": fse_to_transmit,
            "actsWithoutAssessment": [],
        },
        "activity": activity,
        "tomorrow": _build_tomorrow(target_date, db),
    }


def _build_tomorrow(target_date: date, db: DbSession) -> dict:
    tomorrow = target_date + timedelta(days=1)
    t_session = db.query(models.Session).filter(models.Session.date == tomorrow).first()

    if not t_session:
        return {"appointmentsCount": 0, "firstAppointmentTime": None, "firstAppointmentPatient": None, "atRiskPatientsCount": 0}

    t_soins = [s for s in t_session.soins if s.statut == "todo"]
    first = sorted(t_soins, key=lambda x: x.heure or "99:99")[0] if t_soins else None
    at_risk = sum(1 for s in t_soins if s.patient and s.patient.diabetique)

    return {
        "appointmentsCount": len(t_soins),
        "firstAppointmentTime": first.heure if first else None,
        "firstAppointmentPatient": (f"{first.patient.prenom} {first.patient.nom}".strip() if first and first.patient else None),
        "atRiskPatientsCount": at_risk,
    }


def _acte_label(code: str) -> str:
    labels = {
        "SP": "Soin podologique",
        "SP2": "Soin podologique (2e)",
        "SPD": "Soin podologique domicile",
        "OP": "Orthoplastie",
        "OP2": "Orthoplastie (2e)",
    }
    return labels.get(code, code or "Soin")
