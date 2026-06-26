import os
import uuid
from datetime import date, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session as DbSession

import models
from database import get_db

router = APIRouter(prefix="/api", tags=["Prescriptions"])

PRESCRIPTIONS_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "prescriptions")
os.makedirs(PRESCRIPTIONS_DIR, exist_ok=True)


class PrescriptionCreate(BaseModel):
    patientId: Optional[int] = None
    patientName: Optional[str] = None
    prescribedAt: Optional[str] = None
    prescriberName: Optional[str] = None
    prescriberRpps: Optional[str] = None
    prescriberAdeli: Optional[str] = None
    careType: Optional[str] = None
    sessionsPrescribed: Optional[int] = None
    ocrConfidence: Optional[float] = None
    ocrRawText: Optional[str] = None
    ocrFields: Optional[dict] = None
    status: Optional[str] = "active"


@router.post("/prescriptions")
def create_prescription(data: PrescriptionCreate, db: DbSession = Depends(get_db)):
    presc_id = str(uuid.uuid4())
    prescribed_at = None
    if data.prescribedAt:
        try:
            prescribed_at = datetime.strptime(data.prescribedAt, "%Y-%m-%d").date()
        except ValueError:
            pass

    expires_at = None
    if prescribed_at:
        # +1 an. Le 29 février est ramené au 28 si l'année suivante n'est pas bissextile.
        try:
            expires_at = prescribed_at.replace(year=prescribed_at.year + 1)
        except ValueError:
            expires_at = prescribed_at.replace(year=prescribed_at.year + 1, day=28)

    presc = models.Prescription(
        id=presc_id,
        patient_id=data.patientId,
        patient_name=(data.patientName or None),
        prescribed_at=prescribed_at,
        scanned_at=datetime.utcnow(),
        prescriber_name=data.prescriberName,
        prescriber_rpps=data.prescriberRpps,
        prescriber_adeli=data.prescriberAdeli,
        care_type=data.careType,
        sessions_prescribed=data.sessionsPrescribed or 0,
        sessions_completed=0,
        status=_compute_status(prescribed_at, expires_at, data.status),
        expires_at=expires_at,
        ocr_confidence=data.ocrConfidence,
        ocr_raw_text=data.ocrRawText,
        ocr_fields_json=str(data.ocrFields) if data.ocrFields else None,
    )
    db.add(presc)
    db.commit()

    from token_service import try_earn
    reward = try_earn(db, "ordonnance_scannee")

    return {"id": presc_id, "biolEarned": reward["earned"]}


@router.get("/prescriptions")
def list_prescriptions(
    db: DbSession = Depends(get_db),
    patient_id: Optional[int] = None,
    status: Optional[str] = None,
):
    q = db.query(models.Prescription)
    if patient_id is not None:
        q = q.filter(models.Prescription.patient_id == patient_id)
    if status:
        q = q.filter(models.Prescription.status == status)
    items = q.order_by(models.Prescription.scanned_at.desc()).all()
    return [_serialize(p) for p in items]


@router.get("/prescriptions/{presc_id}")
def get_prescription(presc_id: str, db: DbSession = Depends(get_db)):
    p = db.query(models.Prescription).filter(models.Prescription.id == presc_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Ordonnance introuvable")
    return _serialize(p)


@router.put("/prescriptions/{presc_id}")
def update_prescription(presc_id: str, data: PrescriptionCreate, db: DbSession = Depends(get_db)):
    p = db.query(models.Prescription).filter(models.Prescription.id == presc_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Ordonnance introuvable")

    if data.patientId is not None:
        p.patient_id = data.patientId
    if data.prescriberName is not None:
        p.prescriber_name = data.prescriberName
    if data.prescriberRpps is not None:
        p.prescriber_rpps = data.prescriberRpps
    if data.prescriberAdeli is not None:
        p.prescriber_adeli = data.prescriberAdeli
    if data.careType is not None:
        p.care_type = data.careType
    if data.sessionsPrescribed is not None:
        p.sessions_prescribed = data.sessionsPrescribed
    if data.status is not None:
        p.status = data.status
    db.commit()
    return {"ok": True}


@router.delete("/prescriptions/{presc_id}")
def delete_prescription(presc_id: str, db: DbSession = Depends(get_db)):
    p = db.query(models.Prescription).filter(models.Prescription.id == presc_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Ordonnance introuvable")
    if p.image_path and os.path.exists(p.image_path):
        try:
            os.remove(p.image_path)
        except OSError:
            pass
    db.delete(p)
    db.commit()
    return {"ok": True}


@router.post("/prescriptions/ocr")
async def ocr_prescription(file: UploadFile = File(...)):
    """OCR rapide sur une image d'ordonnance via pytesseract."""
    import tempfile, shutil
    try:
        import pytesseract
        from PIL import Image
    except ImportError:
        return {"text": "", "error": "pytesseract non disponible"}

    suffix = os.path.splitext(file.filename or "img.jpg")[1] or ".jpg"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        img = Image.open(tmp_path)
        text = pytesseract.image_to_string(img, lang="fra")
        return {"text": text.strip()}
    except Exception as e:
        return {"text": "", "error": str(e)}
    finally:
        os.unlink(tmp_path)


@router.post("/prescriptions/{presc_id}/image")
async def upload_prescription_image(
    presc_id: str,
    file: UploadFile = File(...),
    db: DbSession = Depends(get_db),
):
    p = db.query(models.Prescription).filter(models.Prescription.id == presc_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Ordonnance introuvable")

    year = datetime.utcnow().year
    year_dir = os.path.join(PRESCRIPTIONS_DIR, str(year))
    os.makedirs(year_dir, exist_ok=True)

    ext = os.path.splitext(file.filename or "img.jpg")[1] or ".jpg"
    filename = f"{presc_id}{ext}"
    filepath = os.path.join(year_dir, filename)

    content = await file.read()
    with open(filepath, "wb") as f:
        f.write(content)

    p.image_path = filepath
    db.commit()
    return {"path": filepath}


def _compute_status(prescribed_at, expires_at, requested_status: str) -> str:
    if requested_status == "pending_sort":
        return "pending_sort"
    if expires_at and date.today() > expires_at:
        return "expired"
    return requested_status or "active"


def _serialize(p: models.Prescription) -> dict:
    return {
        "id": p.id,
        "patientId": p.patient_id,
        "patientName": (f"{p.patient.prenom} {p.patient.nom}".strip() if p.patient else (p.patient_name or None)),
        "prescribedAt": str(p.prescribed_at) if p.prescribed_at else None,
        "scannedAt": p.scanned_at.isoformat() + "Z" if p.scanned_at else None,
        "prescriberName": p.prescriber_name,
        "prescriberRpps": p.prescriber_rpps,
        "prescriberAdeli": p.prescriber_adeli,
        "careType": p.care_type,
        "sessionsPrescribed": p.sessions_prescribed or 0,
        "sessionsCompleted": p.sessions_completed or 0,
        "status": _compute_status(p.prescribed_at, p.expires_at, p.status or "active"),
        "expiresAt": str(p.expires_at) if p.expires_at else None,
        "imagePath": p.image_path,
        "ocrConfidence": p.ocr_confidence,
        "ocrRawText": p.ocr_raw_text,
    }
