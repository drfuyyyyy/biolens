from __future__ import annotations

from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession
import re

import models
from database import get_db
from services.sms_messages import SMSError, get_sms_status, send_sms_via_messages, sms_history_store


router = APIRouter(tags=["sms"])


class SMSSendRequest(BaseModel):
    patient_id: int
    message: str


class SMSCustomSendRequest(BaseModel):
    phone_numbers: list[str]
    message: str


class SMSSendResponse(BaseModel):
    success: bool
    dry_run: bool
    patient_id: int
    phone_last4: str
    history_id: str


class SMSCustomSendResponse(BaseModel):
    total: int
    success: int
    failed: int
    dry_run: bool
    details: list[dict]


def _patient_phone(patient: models.Patient) -> str:
    return (patient.telephone or patient.tel or "").strip()


def _patient_name(patient: models.Patient) -> str:
    return f"{patient.nom} {patient.prenom or ''}".strip()


def _expand_phone_numbers(phone_numbers: list[str]) -> list[str]:
    expanded: list[str] = []
    for raw in phone_numbers:
        for chunk in re.split(r"[,;\n]+", raw):
            cleaned = re.sub(r"\s+", "", chunk).strip()
            if cleaned:
                expanded.append(cleaned)
    return expanded


@router.get("/api/v1/sms/status")
@router.get("/sms/status")
def sms_status():
    return get_sms_status()


@router.post("/api/v1/sms/send", response_model=SMSSendResponse)
@router.post("/sms/send", response_model=SMSSendResponse)
def send_sms(payload: SMSSendRequest, db: DbSession = Depends(get_db)):
    patient = db.get(models.Patient, payload.patient_id)
    if not patient or not patient.actif:
        raise HTTPException(status_code=404, detail="Patient introuvable")

    phone = _patient_phone(patient)
    if not phone:
        raise HTTPException(status_code=422, detail="Aucun numero de telephone renseigne pour ce patient")

    try:
        result = send_sms_via_messages(payload.message, phone)
    except SMSError as exc:
        raise HTTPException(status_code=422, detail=exc.message) from exc

    entry = sms_history_store.save(
        patient_id=patient.id,
        patient_nom=_patient_name(patient),
        message=payload.message,
        phone=result["phone"],
        dry_run=result["dry_run"],
    )
    return SMSSendResponse(
        success=True,
        dry_run=result["dry_run"],
        patient_id=patient.id,
        phone_last4=result["phone"][-4:],
        history_id=entry.id,
    )


@router.post("/api/v1/sms/send-custom", response_model=SMSCustomSendResponse)
@router.post("/sms/send-custom", response_model=SMSCustomSendResponse)
def send_custom_sms(payload: SMSCustomSendRequest):
    phone_numbers = _expand_phone_numbers(payload.phone_numbers)
    if not phone_numbers:
        raise HTTPException(status_code=422, detail="Aucun numero renseigne")

    details = []
    for index, phone in enumerate(phone_numbers, start=1):
        try:
            result = send_sms_via_messages(payload.message, phone)
            entry = sms_history_store.save(
                patient_id=0,
                patient_nom=f"Numero personnalise {index}",
                message=payload.message,
                phone=result["phone"],
                dry_run=result["dry_run"],
            )
            details.append(
                {
                    "phone_last4": result["phone"][-4:],
                    "success": True,
                    "dry_run": result["dry_run"],
                    "history_id": entry.id,
                }
            )
        except SMSError as exc:
            details.append({"phone": phone, "success": False, "error": exc.message})

    success = sum(1 for item in details if item["success"])
    return SMSCustomSendResponse(
        total=len(details),
        success=success,
        failed=len(details) - success,
        dry_run=all(item.get("dry_run", True) for item in details if item["success"]),
        details=details,
    )


@router.get("/api/v1/sms/patients/{patient_id}/history")
@router.get("/sms/patients/{patient_id}/history")
def sms_history(patient_id: int):
    return sms_history_store.entries_for_patient(patient_id)
