import base64
import csv
import io
import secrets
import socket
import time
from datetime import date, datetime
from difflib import SequenceMatcher
from io import StringIO
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import HTMLResponse, RedirectResponse, Response, StreamingResponse
import qrcode
from sqlalchemy import func
from sqlalchemy.orm import Session as DbSession, joinedload

import models
from database import get_db
from soins_schemas import (
    PatientCreate,
    PatientHistoriqueItem,
    PatientLookupLocalCreate,
    PatientLookupLocalRead,
    PatientRead,
    PatientUpdate,
    SessionCreate,
    SessionRead,
    SessionSummary,
    SoinAnnulation,
    SoinCreate,
    SoinFacturationUpdate,
    SoinNoemieMock,
    SoinRead,
    SoinUpdate,
    ComptaJour,
    ComptaResume,
    CorrectionCreate,
    CorrectionRead,
    FacturationConnecteursRead,
    FacturationWorkflowLocalCreate,
    FacturationWorkflowLocalRead,
    SessionCloture,
    SessionPrepareResult,
)
from services.corrections import enregistrer_correction_auto
from services.fse_generator import generer_fse
from services.nir_validator import extraire_infos_nir, valider_nir
from services.ocr_carte_vitale import extraire_donnees_carte_vitale
from services.qr_virement import generer_qr_virement
from services.s3110_generator import generer_s3110
from services.santeos_client import transmettre_fse
from services.psc_client import (
    PSCConfigurationError,
    PSC_STATE_COOKIE,
    build_authorization_url,
    exchange_code_for_tokens,
    psc_client_id,
    psc_redirect_uri,
    refresh_tokens,
    token_expiry_from_response,
)
from psc.config import get_config as get_psc_config
from psc.session import decode_local_session


router = APIRouter(tags=["Soins / Compta"])

MOBILE_CAPTURE_SESSIONS: dict[str, dict] = {}
MOBILE_CAPTURE_TTL_SECONDS = 15 * 60


SENSITIVE_SOIN_FIELDS = {
    "montant",
    "montant_total",
    "statut",
    "mode_paiement",
    "tiers_payant_am",
    "tiers_payant_mutuelle",
    "code_acte",
}


def get_current_praticien(db: DbSession) -> models.Praticien:
    praticien = db.query(models.Praticien).order_by(models.Praticien.id).first()
    if praticien is not None:
        return praticien

    praticien = models.Praticien(
        nom="MARTIN",
        prenom="SOPHIE",
        numero_adeli="123456789",
        numero_rpps="10012345678",
        iban="FR7630006000011234567890189",
    )
    db.add(praticien)
    db.commit()
    db.refresh(praticien)
    return praticien


def get_psc_identity_from_request(request: Request) -> dict:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Session e-CPS locale requise")
    token = auth_header.removeprefix("Bearer ").strip()
    try:
        return decode_local_session(token)
    except Exception:
        raise HTTPException(status_code=401, detail="Session e-CPS locale invalide ou expiree")


def get_or_sync_praticien_from_psc(db: DbSession, identity: dict) -> models.Praticien:
    rpps = identity.get("rpps")
    praticien = None
    if rpps:
        praticien = db.query(models.Praticien).filter(models.Praticien.numero_rpps == rpps).first()
    if praticien is None:
        praticien = db.query(models.Praticien).order_by(models.Praticien.id).first()
    if praticien is None:
        praticien = models.Praticien(
            nom=identity.get("nom") or "MURGIA",
            prenom=identity.get("prenom") or "ALESSIO",
            numero_adeli="123456789",
            numero_rpps=rpps,
            iban="FR7630006000011234567890189",
        )
        db.add(praticien)
    else:
        praticien.nom = identity.get("nom") or praticien.nom
        praticien.prenom = identity.get("prenom") or praticien.prenom
        praticien.numero_rpps = rpps or praticien.numero_rpps
    db.commit()
    db.refresh(praticien)
    return praticien


def get_lan_base_url() -> str:
    override = None
    try:
        import os

        override = os.getenv("BIOLENS_MOBILE_BASE_URL")
    except Exception:
        override = None
    if override:
        return override.rstrip("/")

    ip = "127.0.0.1"
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("8.8.8.8", 80))
            ip = sock.getsockname()[0]
    except Exception:
        try:
            ip = socket.gethostbyname(socket.gethostname())
        except Exception:
            pass
    return f"http://{ip}:8000"


@router.get("/api/v1/auth/psc/status")
def psc_status(db: DbSession = Depends(get_db)):
    praticien = get_current_praticien(db)
    connected = bool(
        praticien.psc_access_token
        and praticien.psc_token_expiry
        and praticien.psc_token_expiry > datetime.utcnow()
    )
    return {
        "configured": bool(psc_client_id()),
        "connected": connected,
        "token_expiry": praticien.psc_token_expiry,
        "redirect_uri": psc_redirect_uri(),
        "praticien": {
            "id": praticien.id,
            "nom": praticien.nom,
            "prenom": praticien.prenom,
            "numero_adeli": praticien.numero_adeli,
            "numero_rpps": praticien.numero_rpps,
        },
    }


@router.get("/api/v1/auth/psc/login")
def psc_login():
    try:
        url, state = build_authorization_url()
    except PSCConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    response = RedirectResponse(url)
    response.set_cookie(
        PSC_STATE_COOKIE,
        state,
        httponly=True,
        samesite="lax",
        max_age=600,
    )
    return response


@router.get("/api/v1/auth/psc/callback")
def psc_callback(
    code: str = Query(...),
    state: str = Query(...),
    saved_state: Optional[str] = Cookie(default=None, alias=PSC_STATE_COOKIE),
    db: DbSession = Depends(get_db),
):
    if not saved_state or saved_state != state:
        raise HTTPException(status_code=400, detail="Etat PSC invalide")
    try:
        tokens = exchange_code_for_tokens(code)
    except PSCConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception:
        raise HTTPException(status_code=502, detail="Echange token PSC impossible")

    praticien = get_current_praticien(db)
    praticien.psc_access_token = tokens.get("access_token")
    praticien.psc_refresh_token = tokens.get("refresh_token")
    praticien.psc_token_expiry = token_expiry_from_response(tokens)
    db.commit()

    response = RedirectResponse("http://127.0.0.1:5174/facturation?psc=connected")
    response.delete_cookie(PSC_STATE_COOKIE)
    return response


@router.post("/api/v1/auth/psc/refresh")
def psc_refresh(db: DbSession = Depends(get_db)):
    praticien = get_current_praticien(db)
    if not praticien.psc_refresh_token:
        raise HTTPException(status_code=400, detail="Aucun refresh token PSC")
    try:
        tokens = refresh_tokens(praticien.psc_refresh_token)
    except PSCConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception:
        raise HTTPException(status_code=502, detail="Rafraichissement PSC impossible")

    praticien.psc_access_token = tokens.get("access_token")
    praticien.psc_refresh_token = tokens.get("refresh_token") or praticien.psc_refresh_token
    praticien.psc_token_expiry = token_expiry_from_response(tokens)
    db.commit()
    return psc_status(db)


def make_qr_data_url(value: str) -> str:
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=3,
    )
    qr.add_data(value)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{encoded}"


def cleanup_mobile_sessions():
    now = time.time()
    expired = [
        token
        for token, capture in MOBILE_CAPTURE_SESSIONS.items()
        if now - capture.get("created_at", now) > MOBILE_CAPTURE_TTL_SECONDS
    ]
    for token in expired:
        MOBILE_CAPTURE_SESSIONS.pop(token, None)


def get_retrocession_base(soin: models.Soin) -> float:
    if soin.patient.acte == "pod":
        return 30.0
    if soin.patient.acte != "soin":
        return 0.0
    if soin.montant == 37:
        return 33.0
    if soin.montant == 40:
        return 34.0
    if soin.montant in (33, 34):
        return float(soin.montant)
    return 0.0


def get_retrocession(soin: models.Soin) -> float:
    return get_retrocession_base(soin) * 0.3


def get_retrocession_site(soin: models.Soin) -> str:
    ville = (soin.patient.ville or "").strip().lower()
    if "courchelettes" in ville:
        return "courchelettes"
    if "libercourt" in ville:
        return "libercourt"
    return "autre"


def build_retrocession_par_site(soins: list[models.Soin]) -> dict[str, float]:
    totals = {"courchelettes": 0.0, "libercourt": 0.0, "autre": 0.0}
    for soin in soins:
        if soin.statut != "fait":
            continue
        totals[get_retrocession_site(soin)] += get_retrocession(soin)
    return totals


def get_deplacement_conserve(soin: models.Soin) -> float:
    if soin.patient.lieu != "domicile":
        return 0.0
    if soin.patient.acte not in ("soin", "pod"):
        return 0.0
    return max(0.0, soin.montant - get_retrocession_base(soin))


def french_weekday(day: date) -> str:
    return ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"][day.weekday()]


def default_montant(patient: models.Patient) -> float:
    if patient.acte == "pod":
        return 32.5 if patient.lieu == "domicile" else 30.0
    if patient.acte == "siad":
        return 35.0
    if patient.acte == "semelle":
        return 100.0
    if patient.acte == "examen_postural":
        return 25.0
    if patient.acte == "soin":
        return 37.0 if patient.lieu == "domicile" else 33.0
    return 0.0


def get_patient_or_404(db: DbSession, patient_id: int) -> models.Patient:
    patient = db.get(models.Patient, patient_id)
    if patient is None or not patient.actif:
        raise HTTPException(status_code=404, detail="Patient introuvable")
    return patient


def get_session_by_date_or_404(db: DbSession, session_date: date) -> models.Session:
    session = db.query(models.Session).filter(models.Session.date == session_date).first()
    if session is None:
        raise HTTPException(status_code=404, detail="Session introuvable")
    return session


def get_or_create_session(db: DbSession, session_date: date) -> models.Session:
    session = db.query(models.Session).filter(models.Session.date == session_date).first()
    if session is not None:
        return session

    session = models.Session(date=session_date, notes="")
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def build_session_summary(session: models.Session) -> SessionSummary:
    soins = session.soins
    total_encaisse = sum(soin.montant for soin in soins if soin.paye)
    total_impaye = sum(soin.montant for soin in soins if soin.statut == "fait" and not soin.paye)
    total_retrocession = sum(get_retrocession(soin) for soin in soins if soin.statut == "fait")
    retrocession_par_site = build_retrocession_par_site(soins)
    encaisse_par_mode = {"esp": 0.0, "cb": 0.0, "chq": 0.0, "vir": 0.0, "teletransmission": 0.0}
    for soin in soins:
        if soin.paye and soin.mode_paiement in encaisse_par_mode:
            encaisse_par_mode[soin.mode_paiement] += soin.montant

    return SessionSummary(
        id=session.id,
        date=session.date,
        notes=session.notes,
        total_encaisse=total_encaisse,
        total_impaye=total_impaye,
        total_retrocession=total_retrocession,
        retrocession_par_site=retrocession_par_site,
        encaisse_par_mode=encaisse_par_mode,
        nb_soins=len(soins),
        nb_soins_faits=sum(1 for soin in soins if soin.statut == "fait"),
        nb_absents=sum(1 for soin in soins if soin.statut == "absent"),
        nb_annules=sum(1 for soin in soins if soin.statut == "annule"),
        cloturee=session.cloturee,
        cloturee_le=session.cloturee_le,
        recap=session.recap,
    )


@router.get("/api/v1/patients", response_model=list[PatientRead])
@router.get("/patients", response_model=list[PatientRead])
def list_patients(db: DbSession = Depends(get_db)):
    return (
        db.query(models.Patient)
        .filter(models.Patient.actif.is_(True))
        .order_by(models.Patient.nom, models.Patient.prenom)
        .all()
    )


@router.post("/api/v1/patients", response_model=PatientRead, status_code=status.HTTP_201_CREATED)
@router.post("/patients", response_model=PatientRead, status_code=status.HTTP_201_CREATED)
def create_patient(payload: PatientCreate, db: DbSession = Depends(get_db)):
    patient = models.Patient(**payload.model_dump())
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


@router.get("/api/v1/patients/{patient_id}", response_model=PatientRead)
@router.get("/patients/{patient_id}", response_model=PatientRead)
def get_patient(patient_id: int, db: DbSession = Depends(get_db)):
    return get_patient_or_404(db, patient_id)


@router.put("/api/v1/patients/{patient_id}", response_model=PatientRead)
@router.put("/patients/{patient_id}", response_model=PatientRead)
def update_patient(patient_id: int, payload: PatientUpdate, db: DbSession = Depends(get_db)):
    patient = get_patient_or_404(db, patient_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(patient, field, value)

    db.commit()
    db.refresh(patient)
    return patient


@router.delete("/api/v1/patients/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
@router.delete("/patients/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_patient(patient_id: int, db: DbSession = Depends(get_db)):
    patient = get_patient_or_404(db, patient_id)
    patient.actif = False
    db.commit()


@router.get("/api/v1/patients/{patient_id}/historique", response_model=list[PatientHistoriqueItem])
@router.get("/patients/{patient_id}/historique", response_model=list[PatientHistoriqueItem])
def patient_historique(patient_id: int, db: DbSession = Depends(get_db)):
    get_patient_or_404(db, patient_id)
    soins = (
        db.query(models.Soin)
        .join(models.Session)
        .options(joinedload(models.Soin.patient), joinedload(models.Soin.session))
        .filter(models.Soin.patient_id == patient_id)
        .order_by(models.Session.date.desc(), models.Soin.ordre.desc(), models.Soin.id.desc())
        .limit(20)
        .all()
    )
    return [
        PatientHistoriqueItem(
            date=soin.session.date,
            statut=soin.statut,
            montant=soin.montant,
            mode_paiement=soin.mode_paiement,
            certif=soin.certif,
            note=soin.note,
            lieu=soin.patient.lieu,
            acte=soin.patient.acte,
        )
        for soin in soins
    ]


def build_patient_historique(patient_id: int, db: DbSession, limit: int = 5) -> list[PatientHistoriqueItem]:
    soins = (
        db.query(models.Soin)
        .join(models.Session)
        .options(joinedload(models.Soin.patient), joinedload(models.Soin.session))
        .filter(models.Soin.patient_id == patient_id)
        .order_by(models.Session.date.desc(), models.Soin.ordre.desc(), models.Soin.id.desc())
        .limit(limit)
        .all()
    )
    return [
        PatientHistoriqueItem(
            date=soin.session.date,
            statut=soin.statut,
            montant=soin.montant,
            mode_paiement=soin.mode_paiement,
            certif=soin.certif,
            note=soin.note,
            lieu=soin.patient.lieu,
            acte=soin.patient.acte,
        )
        for soin in soins
    ]


@router.post("/api/v1/patients/lookup-local", response_model=PatientLookupLocalRead)
def lookup_patient_local(payload: PatientLookupLocalCreate, db: DbSession = Depends(get_db)):
    nir = (payload.nir or "").strip().replace(" ", "").replace(".", "").replace("-", "").upper()
    nom = (payload.nom or "").strip().upper()
    prenom = (payload.prenom or "").strip().upper()

    patient = None
    score = 0.0
    reason = ""
    if nir:
        patient = (
            db.query(models.Patient)
            .filter(models.Patient.actif.is_(True), models.Patient.nir == nir)
            .first()
        )
        if patient is not None:
            score = 1.0
            reason = "nir"

    if patient is None and (nom or prenom):
        wanted = f"{nom} {prenom}".strip()
        candidates = db.query(models.Patient).filter(models.Patient.actif.is_(True)).all()
        best_patient = None
        best_score = 0.0
        best_ratio = 0.0
        for candidate in candidates:
            candidate_name = f"{candidate.nom} {candidate.prenom}".strip().upper()
            ratio = SequenceMatcher(None, wanted, candidate_name).ratio() if wanted else 0.0
            facturation_score = ratio + (0.05 if candidate.acte == "pod" else 0.0)
            if facturation_score > best_score:
                best_score = facturation_score
                best_ratio = ratio
                best_patient = candidate
        if best_patient is not None and best_ratio >= 0.72:
            patient = best_patient
            score = round(best_ratio, 3)
            reason = "nom_prenom"

    if patient is None:
        return {
            "found": False,
            "score": 0.0,
            "reason": "none",
            "patient": None,
            "historique": [],
            "suggested_lieu": "cabinet",
        }

    historique = build_patient_historique(patient.id, db)
    suggested_lieu = patient.lieu_soin or patient.lieu or "cabinet"
    return {
        "found": True,
        "score": score,
        "reason": reason,
        "patient": patient,
        "historique": historique,
        "suggested_lieu": suggested_lieu if suggested_lieu in {"cabinet", "domicile"} else "cabinet",
    }


@router.get("/api/v1/sessions", response_model=list[SessionSummary])
@router.get("/sessions", response_model=list[SessionSummary])
def list_sessions(db: DbSession = Depends(get_db)):
    sessions = (
        db.query(models.Session)
        .options(joinedload(models.Session.soins))
        .order_by(models.Session.date.desc())
        .all()
    )
    return [build_session_summary(session) for session in sessions]


@router.get("/api/v1/sessions/today", response_model=SessionSummary)
@router.get("/sessions/today", response_model=SessionSummary)
def get_today_session(db: DbSession = Depends(get_db)):
    session = get_or_create_session(db, date.today())
    db.refresh(session)
    return build_session_summary(session)


@router.get("/api/v1/sessions/{session_date}", response_model=SessionSummary)
@router.get("/sessions/{session_date}", response_model=SessionSummary)
def get_session(session_date: date, db: DbSession = Depends(get_db)):
    session = get_or_create_session(db, session_date)
    db.refresh(session)
    return build_session_summary(session)


@router.post("/api/v1/sessions", response_model=SessionRead, status_code=status.HTTP_201_CREATED)
@router.post("/sessions", response_model=SessionRead, status_code=status.HTTP_201_CREATED)
def create_session(payload: SessionCreate, db: DbSession = Depends(get_db)):
    existing = db.query(models.Session).filter(models.Session.date == payload.date).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="Une session existe deja pour cette date")

    session = models.Session(date=payload.date, notes=payload.notes)
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.post("/api/v1/sessions/{session_date}/cloture", response_model=SessionSummary)
@router.post("/sessions/{session_date}/cloture", response_model=SessionSummary)
def cloture_session(session_date: date, payload: SessionCloture, db: DbSession = Depends(get_db)):
    session = get_or_create_session(db, session_date)
    session.cloturee = True
    session.cloturee_le = datetime.utcnow()
    session.recap = payload.recap
    db.commit()
    db.refresh(session)
    return build_session_summary(session)


@router.post("/api/v1/sessions/{session_date}/reset", response_model=SessionSummary)
@router.post("/sessions/{session_date}/reset", response_model=SessionSummary)
def reset_session(session_date: date, db: DbSession = Depends(get_db)):
    session = get_or_create_session(db, session_date)
    db.query(models.Correction).filter(
        models.Correction.soin_id.in_(db.query(models.Soin.id).filter(models.Soin.session_id == session.id))
    ).delete(synchronize_session=False)
    db.query(models.Soin).filter(models.Soin.session_id == session.id).delete(synchronize_session=False)
    session.cloturee = False
    session.cloturee_le = None
    session.recap = ""
    db.commit()
    db.refresh(session)
    return build_session_summary(session)


@router.post("/api/v1/sessions/{session_date}/prepare", response_model=SessionPrepareResult)
@router.post("/sessions/{session_date}/prepare", response_model=SessionPrepareResult)
def prepare_session(
    session_date: date,
    ville: str = Query(...),
    db: DbSession = Depends(get_db),
):
    session = get_or_create_session(db, session_date)
    existing_patient_ids = {
        row[0]
        for row in db.query(models.Soin.patient_id).filter(models.Soin.session_id == session.id).all()
    }
    max_ordre = db.query(func.max(models.Soin.ordre)).filter(models.Soin.session_id == session.id).scalar() or 0
    patients = (
        db.query(models.Patient)
        .filter(models.Patient.actif.is_(True))
        .filter(func.lower(models.Patient.ville).like(f"%{ville.lower()}%"))
        .order_by(models.Patient.nom, models.Patient.prenom)
        .all()
    )

    created_soins = []
    skipped = 0
    for patient in patients:
        if patient.id in existing_patient_ids:
            skipped += 1
            continue
        max_ordre += 1
        soin = models.Soin(
            session_id=session.id,
            patient_id=patient.id,
            statut="todo",
            montant=default_montant(patient),
            montant_total=default_montant(patient),
            code_acte="SP",
            ordre=max_ordre,
        )
        db.add(soin)
        created_soins.append(soin)

    db.commit()
    soins = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient))
        .filter(models.Soin.session_id == session.id)
        .order_by(models.Soin.ordre, models.Soin.id)
        .all()
    )
    return SessionPrepareResult(created=len(created_soins), skipped=skipped, soins=soins)


@router.get("/api/v1/soins/session/{session_date}", response_model=list[SoinRead])
@router.get("/api/v1/sessions/{session_date}/soins", response_model=list[SoinRead])
@router.get("/sessions/{session_date}/soins", response_model=list[SoinRead])
def list_soins(session_date: date, db: DbSession = Depends(get_db)):
    session = get_or_create_session(db, session_date)
    return (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient))
        .filter(models.Soin.session_id == session.id)
        .order_by(models.Soin.ordre, models.Soin.id)
        .all()
    )


@router.post("/api/v1/soins/session/{session_date}", response_model=SoinRead, status_code=status.HTTP_201_CREATED)
@router.post("/api/v1/sessions/{session_date}/soins", response_model=SoinRead, status_code=status.HTTP_201_CREATED)
@router.post("/sessions/{session_date}/soins", response_model=SoinRead, status_code=status.HTTP_201_CREATED)
def create_soin(session_date: date, payload: SoinCreate, db: DbSession = Depends(get_db)):
    session = get_or_create_session(db, session_date)
    patient = get_patient_or_404(db, payload.patient_id)

    ordre = payload.ordre
    if ordre == 0:
        max_ordre = (
            db.query(func.max(models.Soin.ordre))
            .filter(models.Soin.session_id == session.id)
            .scalar()
        )
        ordre = (max_ordre or 0) + 1

    data = payload.model_dump(exclude={"ordre"})
    explicit_fields = payload.model_fields_set
    expected_amount = default_montant(patient)

    if "montant" not in explicit_fields:
        data["montant"] = expected_amount
    if "montant_total" not in explicit_fields:
        data["montant_total"] = expected_amount

    if "montant" in explicit_fields and "montant_total" not in explicit_fields:
        data["montant_total"] = data["montant"]
    elif "montant_total" in explicit_fields and "montant" not in explicit_fields:
        data["montant"] = data["montant_total"]

    soin = models.Soin(
        **data,
        session_id=session.id,
        ordre=ordre,
    )
    db.add(soin)
    db.commit()
    db.refresh(soin)
    return soin


@router.put("/api/v1/soins/{soin_id}", response_model=SoinRead)
@router.put("/soins/{soin_id}", response_model=SoinRead)
def update_soin(soin_id: int, payload: SoinUpdate, db: DbSession = Depends(get_db)):
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient))
        .filter(models.Soin.id == soin_id)
        .first()
    )
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")

    data = payload.model_dump(exclude_unset=True)
    if "patient_id" in data:
        get_patient_or_404(db, data["patient_id"])

    statut_avant = soin.statut
    motif_correction = data.pop("motif_correction", None)
    for field, value in data.items():
        if field not in SENSITIVE_SOIN_FIELDS:
            continue
        old_value = getattr(soin, field, None)
        if str(old_value) == str(value):
            continue
        if soin.paye or soin.fse_transmise:
            if not motif_correction:
                raise HTTPException(
                    status_code=422,
                    detail=f"Motif obligatoire pour modifier '{field}' sur un soin deja paye ou transmis",
                )
            enregistrer_correction_auto(db, soin.id, field, str(old_value), str(value), motif_correction)

    if "montant" in data and "montant_total" not in data:
        data["montant_total"] = data["montant"]
    elif "montant_total" in data and "montant" not in data:
        data["montant"] = data["montant_total"]

    for field, value in data.items():
        setattr(soin, field, value)
    soin.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(soin)

    if statut_avant != "fait" and soin.statut == "fait":
        from token_service import earn
        earn(db, "soin_complete")

    return soin


@router.get("/api/v1/soins/{soin_id}", response_model=SoinRead)
@router.get("/soins/{soin_id}", response_model=SoinRead)
def get_soin(soin_id: int, db: DbSession = Depends(get_db)):
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient))
        .filter(models.Soin.id == soin_id)
        .first()
    )
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")
    return soin


@router.delete("/api/v1/soins/{soin_id}", status_code=status.HTTP_204_NO_CONTENT)
@router.delete("/soins/{soin_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_soin(soin_id: int, db: DbSession = Depends(get_db)):
    soin = db.get(models.Soin, soin_id)
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")

    db.delete(soin)
    db.commit()


@router.put("/api/v1/soins/{soin_id}/facturation", response_model=SoinRead)
def update_soin_facturation(soin_id: int, payload: SoinFacturationUpdate, db: DbSession = Depends(get_db)):
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient))
        .filter(models.Soin.id == soin_id)
        .first()
    )
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")

    data = payload.model_dump(exclude_unset=True)
    motif_correction = data.pop("motif_correction", None)
    lieu_soin = data.pop("lieu_soin", None)

    if lieu_soin is not None:
        lieu_soin = lieu_soin.strip().lower()
        if lieu_soin not in {"cabinet", "domicile"}:
            raise HTTPException(status_code=422, detail="lieu_soin doit etre cabinet ou domicile")
        if soin.patient.lieu != lieu_soin:
            if soin.paye or soin.fse_transmise:
                if not motif_correction:
                    raise HTTPException(status_code=422, detail="Motif obligatoire pour modifier le lieu")
                enregistrer_correction_auto(db, soin.id, "lieu_soin", soin.patient.lieu, lieu_soin, motif_correction)
            soin.patient.lieu = lieu_soin
            soin.patient.lieu_soin = lieu_soin
            if "montant_total" not in data and not soin.paye and not soin.fse_transmise:
                expected = 32.5 if lieu_soin == "domicile" else 30.0
                data["montant_total"] = expected
                data["montant_patient"] = expected

    for field, value in data.items():
        if field in {"montant_total", "statut", "mode_paiement", "paye"}:
            old_value = getattr(soin, field, None)
            if str(old_value) != str(value) and (soin.paye or soin.fse_transmise):
                if not motif_correction:
                    raise HTTPException(
                        status_code=422,
                        detail=f"Motif obligatoire pour modifier '{field}' sur un soin deja paye ou transmis",
                    )
                enregistrer_correction_auto(db, soin.id, field, str(old_value), str(value), motif_correction)

    if "montant_total" in data:
        data["montant"] = data["montant_total"]
    elif "montant_patient" in data and "montant_total" not in data:
        data["montant_total"] = data["montant_patient"]
        data["montant"] = data["montant_patient"]

    if data.get("paye") is True and soin.date_paiement is None:
        soin.date_paiement = datetime.utcnow()
    if data.get("paye") is False:
        soin.date_paiement = None

    for field, value in data.items():
        setattr(soin, field, value)
    soin.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(soin)
    return soin


@router.post("/api/v1/soins/{soin_id}/annuler", response_model=SoinRead)
def annuler_soin(soin_id: int, payload: SoinAnnulation, db: DbSession = Depends(get_db)):
    motif = payload.motif.strip()
    if not motif:
        raise HTTPException(status_code=422, detail="Motif d'annulation obligatoire")
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient))
        .filter(models.Soin.id == soin_id)
        .first()
    )
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")
    old_status = soin.statut
    if old_status != "annule":
        enregistrer_correction_auto(db, soin.id, "statut", old_status, "annule", motif)
    soin.statut = "annule"
    soin.paye = False
    soin.fse_acceptee = False if soin.fse_transmise else soin.fse_acceptee
    soin.roc_statut = "annule"
    soin.note = f"{soin.note}\nAnnulation: {motif}".strip()
    soin.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(soin)
    return soin


@router.post("/api/v1/soins/{soin_id}/noemie-mock", response_model=SoinRead)
def noemie_mock(soin_id: int, payload: SoinNoemieMock, db: DbSession = Depends(get_db)):
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient))
        .filter(models.Soin.id == soin_id)
        .first()
    )
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")
    if not soin.fse_transmise:
        raise HTTPException(status_code=422, detail="FSE non transmise")
    old_value = soin.fse_acceptee
    soin.fse_acceptee = payload.accepte
    soin.roc_statut = "accepte" if payload.accepte else "refuse"
    soin.fse_retour_noemie = {
        "sandbox": True,
        "accepte": payload.accepte,
        "motif": payload.motif,
        "recu_le": datetime.utcnow().isoformat(),
    }
    if old_value != payload.accepte:
        enregistrer_correction_auto(
            db,
            soin.id,
            "fse_acceptee",
            str(old_value),
            str(payload.accepte),
            payload.motif or "retour_noemie_mock",
        )
    db.commit()
    db.refresh(soin)
    return soin


@router.post("/api/v1/soins/{soin_id}/generer-fse")
@router.post("/soins/{soin_id}/generer-fse")
def generer_fse_soin(soin_id: int, db: DbSession = Depends(get_db)):
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient), joinedload(models.Soin.session))
        .filter(models.Soin.id == soin_id)
        .first()
    )
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")
    praticien = get_current_praticien(db)
    try:
        fse_data = generer_fse(soin, soin.patient, praticien)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    soin.fse_generee = True
    db.commit()
    return fse_data


@router.post("/api/v1/soins/{soin_id}/transmettre")
@router.post("/soins/{soin_id}/transmettre")
async def transmettre_soin(soin_id: int, background_tasks: BackgroundTasks, db: DbSession = Depends(get_db)):
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient), joinedload(models.Soin.session))
        .filter(models.Soin.id == soin_id)
        .first()
    )
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")
    if soin.fse_transmise:
        raise HTTPException(status_code=400, detail="FSE deja transmise")
    if not soin.fse_generee:
        soin.fse_generee = True

    praticien = get_current_praticien(db)
    try:
        fse_data = generer_fse(soin, soin.patient, praticien)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    background_tasks.add_task(_transmettre_et_enregistrer, soin.id, fse_data, praticien.id)
    db.commit()
    return {"status": "transmission_en_cours", "soin_id": soin_id}


async def _transmettre_et_enregistrer(soin_id: int, fse_data: dict, praticien_id: int):
    from database import SessionLocal

    db = SessionLocal()
    try:
        soin = db.get(models.Soin, soin_id)
        praticien = db.get(models.Praticien, praticien_id)
        if soin is None or praticien is None:
            return
        resultat = await transmettre_fse(fse_data, praticien.santeos_client_id, praticien.santeos_client_secret)
        soin.fse_transmise = True
        soin.fse_id_concentrateur = resultat.get("id")
        soin.fse_date_transmission = datetime.utcnow()
        soin.fse_acceptee = None
        db.commit()
    finally:
        db.close()


@router.get("/api/v1/soins/{soin_id}/qr-virement")
@router.get("/soins/{soin_id}/qr-virement")
def get_qr_virement(soin_id: int, db: DbSession = Depends(get_db)):
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.session))
        .filter(models.Soin.id == soin_id)
        .first()
    )
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")
    praticien = get_current_praticien(db)
    reference = f"SOIN-{soin.id}-{soin.session.date.strftime('%Y%m%d')}"
    montant = soin.montant_patient or soin.montant_total or soin.montant
    qr_b64 = generer_qr_virement(
        iban=praticien.iban,
        nom_beneficiaire=f"{praticien.prenom} {praticien.nom}",
        montant=montant,
        reference=reference,
    )
    return {"qr_code": qr_b64, "reference": reference, "montant": montant}


@router.get("/api/v1/soins/{soin_id}/s3110")
@router.get("/soins/{soin_id}/s3110")
def get_s3110(soin_id: int, db: DbSession = Depends(get_db)):
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient), joinedload(models.Soin.session))
        .filter(models.Soin.id == soin_id)
        .first()
    )
    if soin is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")
    pdf = generer_s3110(soin, soin.patient, get_current_praticien(db))
    return Response(content=pdf, media_type="application/pdf")


@router.post("/api/v1/patients/ocr")
@router.post("/patients/ocr")
async def ocr_carte_vitale(file: UploadFile = File(...)):
    image_bytes = await file.read()
    try:
        return extraire_donnees_carte_vitale(image_bytes)
    except Exception:
        return {
            "nir": None,
            "nom": None,
            "prenom": None,
            "confiance": "faible",
            "nir_valide": False,
            "texte_brut": "",
            "message": "OCR indisponible ou photo illisible",
        }


@router.post("/api/v1/mobile-captures")
def create_mobile_capture():
    cleanup_mobile_sessions()
    token = secrets.token_urlsafe(24)
    base_url = get_lan_base_url()
    url = f"{base_url}/mobile/carte-vitale/{token}"
    MOBILE_CAPTURE_SESSIONS[token] = {
        "created_at": time.time(),
        "status": "waiting",
        "result": None,
    }
    return {
        "token": token,
        "url": url,
        "qr_code": make_qr_data_url(url),
        "expires_in": MOBILE_CAPTURE_TTL_SECONDS,
    }


@router.get("/api/v1/mobile-captures/{token}")
def get_mobile_capture_status(token: str):
    cleanup_mobile_sessions()
    capture = MOBILE_CAPTURE_SESSIONS.get(token)
    if capture is None:
        raise HTTPException(status_code=404, detail="Session photo introuvable ou expiree")
    return {
        "status": capture["status"],
        "result": capture.get("result"),
        "photo": capture.get("photo"),
    }


@router.post("/api/v1/mobile-captures/{token}/upload")
async def upload_mobile_capture(token: str, file: UploadFile = File(...)):
    cleanup_mobile_sessions()
    capture = MOBILE_CAPTURE_SESSIONS.get(token)
    if capture is None:
        raise HTTPException(status_code=404, detail="Session photo introuvable ou expiree")

    image_bytes = await file.read()
    try:
        result = extraire_donnees_carte_vitale(image_bytes)
    except Exception:
        result = {
            "nir": None,
            "nom": None,
            "prenom": None,
            "confiance": "faible",
            "nir_valide": False,
            "texte_brut": "",
            "message": "OCR indisponible ou photo illisible",
        }
    capture["status"] = "done"
    capture["result"] = result
    capture["photo"] = f"data:{file.content_type or 'image/jpeg'};base64,{base64.b64encode(image_bytes).decode('utf-8')}"
    return {"status": "done", "result": result}


@router.get("/mobile/carte-vitale/{token}", response_class=HTMLResponse)
def mobile_capture_page(token: str):
    cleanup_mobile_sessions()
    if token not in MOBILE_CAPTURE_SESSIONS:
        return HTMLResponse(
            "<html><body style='font-family: system-ui; padding: 24px;'>Session expiree. Recommence depuis BioLens.</body></html>",
            status_code=404,
        )

    return HTMLResponse(
        f"""<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>BioLens - Photo carte vitale</title>
  <style>
    * {{ box-sizing: border-box; }}
    html, body {{ min-height: 100%; }}
    body {{ margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f5f6fb; color: #17171f; }}
    main {{ max-width: 560px; margin: 0 auto; min-height: 100dvh; padding: max(10px, env(safe-area-inset-top)) 10px max(14px, env(safe-area-inset-bottom)); }}
    .panel {{ background: white; border: 1px solid #dddfea; border-radius: 16px; padding: 14px; box-shadow: 0 10px 30px rgba(20, 20, 40, 0.08); }}
    h1 {{ font-size: clamp(24px, 7vw, 34px); margin: 0 0 6px; }}
    p {{ color: #676779; line-height: 1.35; margin: 0; font-size: 15px; }}
    .scanner {{ position: relative; overflow: hidden; margin-top: 12px; border-radius: 14px; background: #0f172a; aspect-ratio: 1.586 / 1; touch-action: none; }}
    #preview {{ position: absolute; left: 0; top: 0; display: none; max-width: none; max-height: none; user-select: none; -webkit-user-select: none; touch-action: none; }}
    canvas {{ display: none; }}
    .placeholder {{ position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 22px; color: #d1d5db; text-align: center; font-weight: 700; }}
    .frame {{ position: absolute; inset: 6%; border: 3px solid #34d399; border-radius: 16px; box-shadow: 0 0 0 999px rgba(0,0,0,0.22); pointer-events: none; }}
    .frame-label {{ position: absolute; left: 9%; right: 9%; bottom: 9%; border-radius: 10px; background: rgba(15,23,42,.78); color: white; padding: 8px 10px; font-size: 13px; font-weight: 700; text-align: center; pointer-events: none; }}
    .hint {{ margin-top: 10px; padding: 10px; border: 1px dashed #c7c9d6; border-radius: 12px; background: #fafafa; }}
    input[type=file] {{ position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }}
    .zoom-row {{ display: none; margin-top: 10px; gap: 10px; align-items: center; }}
    .zoom-row label {{ font-size: 13px; font-weight: 700; color: #475569; }}
    input[type=range] {{ width: 100%; accent-color: #4f46e5; }}
    .controls {{ position: sticky; bottom: max(8px, env(safe-area-inset-bottom)); margin-top: 10px; display: grid; grid-template-columns: 1fr; gap: 8px; padding-top: 4px; background: linear-gradient(180deg, rgba(255,255,255,0), #fff 18%); }}
    button {{ width: 100%; min-height: 48px; border: 0; border-radius: 10px; background: #4f46e5; color: white; font-size: 16px; font-weight: 800; }}
    #retake {{ display: none; background: #334155; }}
    button:disabled {{ opacity: 0.55; }}
    .status {{ margin-top: 10px; padding: 10px; border-radius: 10px; background: #eef2ff; color: #3730a3; font-size: 14px; }}
    .pipeline {{ margin-top: 10px; padding: 10px; border-radius: 12px; background: #f8fafc; color: #475569; font-size: 12px; line-height: 1.45; }}
  </style>
</head>
<body>
  <main>
    <div class="panel">
      <h1>Photo carte vitale</h1>
      <p>Prends la photo, puis déplace/zoome pour faire rentrer uniquement la carte dans le cadre vert.</p>
      <div id="scanner" class="scanner">
        <img id="preview" alt="Aperçu carte vitale" />
        <canvas id="canvas"></canvas>
        <div id="placeholder" class="placeholder">Aucune photo<br/>Appuie sur Prendre la photo</div>
        <div class="frame"></div>
        <div class="frame-label">Carte entière dans le cadre vert</div>
      </div>
      <div class="zoom-row" id="zoomRow">
        <label for="zoom">Zoom</label>
        <input id="zoom" type="range" min="1" max="2.8" step="0.02" value="1" />
      </div>
      <div class="hint">
        <p>Astuce : garde le NIR bien net et horizontal. BioLens enverra seulement le recadrage de la carte, pas toute la photo.</p>
        <input id="file" type="file" accept="image/*" capture="environment" />
      </div>
      <div class="controls">
        <button id="native" type="button">Prendre la photo</button>
        <button id="retake" type="button">Reprendre</button>
        <button id="submit" type="button" disabled>Envoyer à BioLens</button>
      </div>
      <div id="status" class="status">En attente de la photo.</div>
      <div class="pipeline">
        Carte physique → photo caméra · Recadrage téléphone · NIR → OCR Tesseract offline · Vérification → clé locale · Identité/droits → INSi/ADRi via PSC · FSE → SANTEOS
      </div>
    </div>
  </main>
  <script>
    const scanner = document.getElementById("scanner");
    const preview = document.getElementById("preview");
    const placeholder = document.getElementById("placeholder");
    const canvas = document.getElementById("canvas");
    const native = document.getElementById("native");
    const retake = document.getElementById("retake");
    const fileInput = document.getElementById("file");
    const statusBox = document.getElementById("status");
    const submit = document.getElementById("submit");
    const zoom = document.getElementById("zoom");
    const zoomRow = document.getElementById("zoomRow");

    let imageReady = false;
    let objectUrl = null;
    let baseScale = 1;
    let zoomValue = 1;
    let offsetX = 0;
    let offsetY = 0;
    let dragStart = null;

    function clampOffsets() {{
      if (!imageReady) return;
      const rect = scanner.getBoundingClientRect();
      const width = preview.naturalWidth * baseScale * zoomValue;
      const height = preview.naturalHeight * baseScale * zoomValue;
      if (width <= rect.width) offsetX = (rect.width - width) / 2;
      else offsetX = Math.min(0, Math.max(rect.width - width, offsetX));
      if (height <= rect.height) offsetY = (rect.height - height) / 2;
      else offsetY = Math.min(0, Math.max(rect.height - height, offsetY));
    }}

    function renderPreview() {{
      if (!imageReady) return;
      clampOffsets();
      const scale = baseScale * zoomValue;
      preview.style.width = preview.naturalWidth + "px";
      preview.style.height = preview.naturalHeight + "px";
      preview.style.transformOrigin = "0 0";
      preview.style.transform = "translate(" + offsetX + "px, " + offsetY + "px) scale(" + scale + ")";
    }}

    function setupImage(file) {{
      imageReady = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(file);
      preview.onload = () => {{
        const rect = scanner.getBoundingClientRect();
        baseScale = Math.max(rect.width / preview.naturalWidth, rect.height / preview.naturalHeight);
        zoomValue = 1;
        zoom.value = "1";
        offsetX = (rect.width - preview.naturalWidth * baseScale) / 2;
        offsetY = (rect.height - preview.naturalHeight * baseScale) / 2;
        imageReady = true;
        placeholder.style.display = "none";
        preview.style.display = "block";
        zoomRow.style.display = "flex";
        native.style.display = "none";
        retake.style.display = "block";
        submit.disabled = false;
        renderPreview();
        statusBox.textContent = "Ajuste la carte dans le cadre vert, puis envoie à BioLens.";
      }};
      preview.src = objectUrl;
    }}

    function cropCardBlob() {{
      const rect = scanner.getBoundingClientRect();
      const frame = {{
        x: rect.width * 0.06,
        y: rect.height * 0.06,
        width: rect.width * 0.88,
        height: rect.height * 0.88,
      }};
      const scale = baseScale * zoomValue;
      const sx = Math.max(0, (frame.x - offsetX) / scale);
      const sy = Math.max(0, (frame.y - offsetY) / scale);
      const sw = Math.min(preview.naturalWidth - sx, frame.width / scale);
      const sh = Math.min(preview.naturalHeight - sy, frame.height / scale);
      canvas.width = 1400;
      canvas.height = Math.round(1400 / 1.586);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(preview, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.96));
    }}

    native.addEventListener("click", () => fileInput.click());

    fileInput.addEventListener("change", () => {{
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      setupImage(file);
    }});

    zoom.addEventListener("input", () => {{
      const previous = zoomValue;
      zoomValue = Number(zoom.value);
      const rect = scanner.getBoundingClientRect();
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      offsetX = centerX - ((centerX - offsetX) / previous) * zoomValue;
      offsetY = centerY - ((centerY - offsetY) / previous) * zoomValue;
      renderPreview();
    }});

    scanner.addEventListener("pointerdown", (event) => {{
      if (!imageReady) return;
      scanner.setPointerCapture(event.pointerId);
      dragStart = {{ x: event.clientX, y: event.clientY, offsetX, offsetY }};
    }});

    scanner.addEventListener("pointermove", (event) => {{
      if (!dragStart) return;
      offsetX = dragStart.offsetX + event.clientX - dragStart.x;
      offsetY = dragStart.offsetY + event.clientY - dragStart.y;
      renderPreview();
    }});

    scanner.addEventListener("pointerup", () => {{
      dragStart = null;
    }});
    scanner.addEventListener("pointercancel", () => {{
      dragStart = null;
    }});

    retake.addEventListener("click", () => {{
      imageReady = false;
      preview.removeAttribute("src");
      preview.style.display = "none";
      preview.style.transform = "";
      placeholder.style.display = "flex";
      zoomRow.style.display = "none";
      native.style.display = "block";
      retake.style.display = "none";
      submit.disabled = true;
      fileInput.value = "";
      statusBox.textContent = "Reprends la photo, puis ajuste le cadrage.";
    }});

    submit.addEventListener("click", async () => {{
      if (!imageReady) return;
      submit.disabled = true;
      statusBox.textContent = "Recadrage, envoi et OCR en cours...";
      const blob = await cropCardBlob();
      if (!blob) {{
        statusBox.textContent = "Recadrage impossible. Reprends la photo.";
        submit.disabled = false;
        return;
      }}
      const data = new FormData();
      data.append("file", blob, "carte-vitale-cadree.jpg");
      try {{
        const response = await fetch("/api/v1/mobile-captures/{token}/upload", {{ method: "POST", body: data }});
        if (!response.ok) throw new Error("upload");
        statusBox.textContent = "Photo reçue. Tu peux revenir sur BioLens.";
      }} catch (error) {{
        statusBox.textContent = "Envoi impossible. Vérifie que le téléphone est sur le même Wi-Fi que l'ordinateur.";
	        submit.disabled = false;
	      }}
    }});
  </script>
</body>
</html>"""
    )


@router.post("/api/v1/patients/{patient_id}/certifier-ins")
@router.post("/patients/{patient_id}/certifier-ins")
def certifier_ins(patient_id: int, db: DbSession = Depends(get_db)):
    patient = get_patient_or_404(db, patient_id)
    if patient.nir and not valider_nir(patient.nir):
        raise HTTPException(status_code=422, detail="NIR invalide")
    if patient.nir:
        infos = extraire_infos_nir(patient.nir)
        patient.sexe = patient.sexe or infos["sexe"]
        if patient.date_naissance is None:
            patient.date_naissance = date(
                int(infos["annee_naissance"]),
                max(1, min(12, int(infos["mois_naissance"]))),
                1,
            )
    patient.nir_certifie = True
    db.commit()
    return {"status": "certifie_sandbox", "patient_id": patient_id}


@router.post("/api/v1/patients/{patient_id}/verifier-droits")
@router.post("/patients/{patient_id}/verifier-droits")
def verifier_droits(patient_id: int, db: DbSession = Depends(get_db)):
    patient = get_patient_or_404(db, patient_id)
    patient.droits_am = {"sandbox": True, "droits_ouverts": True}
    patient.droits_maj_le = datetime.utcnow()
    db.commit()
    return patient.droits_am


@router.get("/api/v1/facturation/connecteurs", response_model=FacturationConnecteursRead)
def facturation_connecteurs():
    psc_mode = get_psc_config().mode
    return {
        "psc": {
            "mode": psc_mode,
            "status": "pret" if psc_mode == "mock" else "configuration_requise",
            "label": "e-CPS local mock" if psc_mode == "mock" else "Pro Sante Connect BAS/prod",
        },
        "insi": {
            "mode": "mock",
            "status": "pret",
            "label": "Certification identite sandbox locale",
        },
        "adri": {
            "mode": "mock",
            "status": "pret",
            "label": "Droits AM sandbox locaux",
        },
        "santeos": {
            "mode": "mock",
            "status": "pret",
            "label": "FSE interne sandbox, sans reseau",
        },
    }


@router.post("/api/v1/facturation/workflow-local", response_model=FacturationWorkflowLocalRead)
def facturation_workflow_local(
    payload: FacturationWorkflowLocalCreate,
    request: Request,
    db: DbSession = Depends(get_db),
):
    identity = get_psc_identity_from_request(request)
    praticien = get_or_sync_praticien_from_psc(db, identity)

    nir = payload.nir.strip().replace(" ", "").replace(".", "").replace("-", "").upper()
    nom = payload.nom.strip().upper()
    prenom = payload.prenom.strip()
    lieu_soin = payload.lieu_soin.strip().lower()
    soin_date = payload.date_soin or date.today()

    if lieu_soin not in {"cabinet", "domicile"}:
        raise HTTPException(status_code=422, detail="lieu_soin doit etre cabinet ou domicile")
    if not nom or not prenom:
        raise HTTPException(status_code=422, detail="Nom et prenom obligatoires")
    if not valider_nir(nir):
        raise HTTPException(status_code=422, detail="NIR invalide")

    patient = None
    if payload.patient_id is not None:
        patient = (
            db.query(models.Patient)
            .filter(models.Patient.id == payload.patient_id, models.Patient.actif.is_(True))
            .first()
        )
        if patient is None:
            raise HTTPException(status_code=404, detail="Patient existant introuvable")

    if patient is None:
        patient = (
            db.query(models.Patient)
            .filter(models.Patient.actif.is_(True), models.Patient.nir == nir)
            .first()
        )
    patient_created = patient is None
    if patient is None:
        patient = models.Patient(
            nir=nir,
            nom=nom,
            nom_naissance=nom,
            prenom=prenom,
            tel="",
            telephone=None,
            email=None,
            adresse="",
            code_postal=None,
            code_acces="",
            ville="",
            lieu=lieu_soin,
            lieu_soin=lieu_soin,
            acte="pod",
            is_confrere=False,
            prescripteur=None,
        )
        db.add(patient)
    else:
        patient.nom = nom
        patient.nom_naissance = patient.nom_naissance or nom
        patient.prenom = prenom
        patient.lieu = lieu_soin
        patient.lieu_soin = lieu_soin
        patient.acte = "pod"

    infos = extraire_infos_nir(nir)
    patient.sexe = patient.sexe or infos["sexe"]
    if patient.date_naissance is None:
        patient.date_naissance = date(
            int(infos["annee_naissance"]),
            max(1, min(12, int(infos["mois_naissance"]))),
            1,
        )
    patient.nir_certifie = True
    patient.droits_am = {
        "sandbox": True,
        "droits_ouverts": True,
        "source": "ADRi mock local",
        "psc_rpps": identity.get("rpps"),
    }
    patient.droits_maj_le = datetime.utcnow()
    db.commit()
    db.refresh(patient)

    session = get_or_create_session(db, soin_date)
    amount = 32.5 if lieu_soin == "domicile" else 30.0
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient), joinedload(models.Soin.session))
        .filter(
            models.Soin.session_id == session.id,
            models.Soin.patient_id == patient.id,
            models.Soin.code_acte == "SP",
            models.Soin.statut != "annule",
        )
        .order_by(models.Soin.id.desc())
        .first()
    )
    soin_created = soin is None
    if soin is None:
        max_ordre = db.query(func.max(models.Soin.ordre)).filter(models.Soin.session_id == session.id).scalar() or 0
        soin = models.Soin(
            session_id=session.id,
            patient_id=patient.id,
            praticien_id=praticien.id,
            code_acte="SP",
            libelle_acte="Soin Podologique",
            quantite=1,
            statut="todo",
            certif=True,
            montant=amount,
            montant_total=amount,
            montant_patient=amount,
            paye=False,
            tiers_payant_am=False,
            tiers_payant_mutuelle=False,
            note="Cree depuis workflow local carte Vitale - FSE sandbox preparee",
            ordre=max_ordre + 1,
        )
        db.add(soin)
    else:
        soin.praticien_id = praticien.id
        soin.certif = True
        soin.libelle_acte = soin.libelle_acte or "Soin Podologique"
        if not soin.paye and not soin.fse_transmise:
            soin.montant = amount
            soin.montant_total = amount
            soin.montant_patient = amount

    db.commit()
    soin = (
        db.query(models.Soin)
        .options(joinedload(models.Soin.patient), joinedload(models.Soin.session))
        .filter(models.Soin.id == soin.id)
        .first()
    )
    fse_data = generer_fse(soin, patient, praticien)
    soin.fse_generee = True
    soin.fse_acceptee = None
    db.commit()
    db.refresh(patient)
    db.refresh(soin)

    return {
        "patient": patient,
        "soin": soin,
        "praticien": {
            "id": str(praticien.id),
            "nom": praticien.nom,
            "prenom": praticien.prenom,
            "rpps": praticien.numero_rpps,
            "adeli": praticien.numero_adeli,
        },
        "fse": fse_data,
        "patient_created": patient_created,
        "soin_created": soin_created,
        "workflow": {
            "psc": "mock_valide",
            "insi": "certifie_sandbox",
            "adri": "droits_sandbox",
            "fse": "generee_sandbox",
        },
    }


@router.get("/api/v1/corrections", response_model=list[CorrectionRead])
@router.get("/corrections", response_model=list[CorrectionRead])
def list_corrections(soin_id: int = None, db: DbSession = Depends(get_db)):
    query = db.query(models.Correction).order_by(models.Correction.corrige_le.desc())
    if soin_id is not None:
        query = query.filter(models.Correction.soin_id == soin_id)
    return query.all()


@router.post("/api/v1/corrections", response_model=CorrectionRead, status_code=status.HTTP_201_CREATED)
@router.post("/corrections", response_model=CorrectionRead, status_code=status.HTTP_201_CREATED)
def create_correction(payload: CorrectionCreate, db: DbSession = Depends(get_db)):
    if db.get(models.Soin, payload.soin_id) is None:
        raise HTTPException(status_code=404, detail="Soin introuvable")
    correction = models.Correction(**payload.model_dump())
    db.add(correction)
    db.commit()
    db.refresh(correction)
    return correction


@router.get("/api/v1/corrections/soin/{soin_id}", response_model=list[CorrectionRead])
@router.get("/corrections/soin/{soin_id}", response_model=list[CorrectionRead])
def list_corrections_soin(soin_id: int, db: DbSession = Depends(get_db)):
    return (
        db.query(models.Correction)
        .filter(models.Correction.soin_id == soin_id)
        .order_by(models.Correction.corrige_le)
        .all()
    )


@router.get("/api/v1/compta/resume", response_model=ComptaResume)
@router.get("/compta/resume", response_model=ComptaResume)
def compta_resume(
    date_from: date = Query(..., alias="from"),
    date_to: date = Query(..., alias="to"),
    db: DbSession = Depends(get_db),
):
    if date_from > date_to:
        raise HTTPException(status_code=400, detail="La date de debut doit preceder la date de fin")

    soins = (
        db.query(models.Soin)
        .join(models.Session)
        .join(models.Patient)
        .options(joinedload(models.Soin.session), joinedload(models.Soin.patient))
        .filter(models.Session.date >= date_from, models.Session.date <= date_to)
        .order_by(models.Session.date, models.Soin.ordre, models.Soin.id)
        .all()
    )

    par_mode = {"esp": 0.0, "cb": 0.0, "chq": 0.0, "vir": 0.0, "teletransmission": 0.0}
    par_lieu = {"cabinet": 0.0, "domicile": 0.0}
    retrocession_par_site = {"courchelettes": 0.0, "libercourt": 0.0, "autre": 0.0}
    par_jour_data: dict[date, dict[str, float | int]] = {}

    total_encaisse = 0.0
    total_impaye = 0.0
    total_retrocession = 0.0
    nb_soins_faits = 0
    nb_absents = 0
    nb_annules = 0

    for soin in soins:
        jour = soin.session.date
        if jour not in par_jour_data:
            par_jour_data[jour] = {
                "encaisse": 0.0,
                "impaye": 0.0,
                "retrocession": 0.0,
                "soins": 0,
                "absents": 0,
                "annules": 0,
            }

        if soin.statut == "fait":
            nb_soins_faits += 1
            par_jour_data[jour]["soins"] += 1
            retrocession = get_retrocession(soin)
            total_retrocession += retrocession
            retrocession_par_site[get_retrocession_site(soin)] += retrocession
            par_jour_data[jour]["retrocession"] += retrocession

            if soin.paye:
                total_encaisse += soin.montant
                par_jour_data[jour]["encaisse"] += soin.montant

                if soin.mode_paiement in par_mode:
                    par_mode[soin.mode_paiement] += soin.montant

                if soin.patient.lieu in par_lieu:
                    par_lieu[soin.patient.lieu] += soin.montant
            else:
                total_impaye += soin.montant
                par_jour_data[jour]["impaye"] += soin.montant
        elif soin.statut == "absent":
            nb_absents += 1
            par_jour_data[jour]["absents"] += 1
        elif soin.statut == "annule":
            nb_annules += 1
            par_jour_data[jour]["annules"] += 1

    par_jour = [
        ComptaJour(
            date=jour,
            encaisse=float(values["encaisse"]),
            impaye=float(values["impaye"]),
            retrocession=float(values["retrocession"]),
            soins=int(values["soins"]),
            absents=int(values["absents"]),
            annules=int(values["annules"]),
        )
        for jour, values in sorted(par_jour_data.items())
    ]

    return ComptaResume(
        periode={"from": date_from, "to": date_to},
        total_encaisse=total_encaisse,
        total_impaye=total_impaye,
        total_retrocession=total_retrocession,
        retrocession_par_site=retrocession_par_site,
        nb_soins_faits=nb_soins_faits,
        nb_absents=nb_absents,
        nb_annules=nb_annules,
        par_mode=par_mode,
        par_lieu=par_lieu,
        par_jour=par_jour,
    )


@router.get("/api/v1/compta/export/csv")
@router.get("/compta/export/csv")
def export_compta_csv(
    date_from: date = Query(..., alias="from"),
    date_to: date = Query(..., alias="to"),
    db: DbSession = Depends(get_db),
):
    if date_from > date_to:
        raise HTTPException(status_code=400, detail="La date de debut doit preceder la date de fin")

    soins = (
        db.query(models.Soin)
        .join(models.Session)
        .join(models.Patient)
        .options(joinedload(models.Soin.session), joinedload(models.Soin.patient))
        .filter(models.Session.date >= date_from, models.Session.date <= date_to)
        .order_by(models.Session.date, models.Soin.ordre, models.Soin.id)
        .all()
    )

    output = StringIO()
    output.write("\ufeff")
    writer = csv.writer(output, delimiter=";")
    writer.writerow(["Export comptable BioLens"])
    writer.writerow(["Periode", date_from.isoformat(), date_to.isoformat()])
    writer.writerow([])
    writer.writerow([
        "date",
        "jour",
        "patient",
        "telephone",
        "ville",
        "lieu",
        "acte",
        "statut",
        "periode",
        "heure",
        "montant_total",
        "encaisse",
        "impaye",
        "mode_paiement",
        "certificat",
        "base_retrocession",
        "retrocession_30",
        "deplacement_conserve",
        "note",
    ])

    total_attendu = 0.0
    total_encaisse = 0.0
    total_impaye = 0.0
    total_base_retrocession = 0.0
    total_retrocession = 0.0
    total_deplacement = 0.0

    for soin in soins:
        patient_name = f"{soin.patient.nom} {soin.patient.prenom}".strip()
        is_fait = soin.statut == "fait"
        encaisse = soin.montant if is_fait and soin.paye else 0.0
        impaye = soin.montant if is_fait and not soin.paye else 0.0
        base_retrocession = get_retrocession_base(soin) if is_fait else 0.0
        retrocession = get_retrocession(soin) if is_fait else 0.0
        deplacement = get_deplacement_conserve(soin) if is_fait else 0.0

        if is_fait:
            total_attendu += soin.montant
            total_encaisse += encaisse
            total_impaye += impaye
            total_base_retrocession += base_retrocession
            total_retrocession += retrocession
            total_deplacement += deplacement

        writer.writerow([
            soin.session.date.isoformat(),
            french_weekday(soin.session.date),
            patient_name,
            soin.patient.tel,
            soin.patient.ville,
            soin.patient.lieu,
            soin.patient.acte,
            soin.statut,
            soin.periode,
            soin.heure,
            f"{soin.montant:.2f}",
            f"{encaisse:.2f}",
            f"{impaye:.2f}",
            soin.mode_paiement or "",
            "oui" if soin.certif else "non",
            f"{base_retrocession:.2f}",
            f"{retrocession:.2f}",
            f"{deplacement:.2f}",
            soin.note,
        ])

    writer.writerow([])
    writer.writerow(["TOTAUX"])
    writer.writerow(["total_attendu", f"{total_attendu:.2f}"])
    writer.writerow(["total_encaisse", f"{total_encaisse:.2f}"])
    writer.writerow(["total_impaye", f"{total_impaye:.2f}"])
    writer.writerow(["base_retrocession", f"{total_base_retrocession:.2f}"])
    writer.writerow(["retrocession_30", f"{total_retrocession:.2f}"])
    writer.writerow(["deplacement_conserve", f"{total_deplacement:.2f}"])

    output.seek(0)
    filename = f"compta_{date_from.isoformat()}_{date_to.isoformat()}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
