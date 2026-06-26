import json
import uuid
from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import extract, func
from sqlalchemy.orm import Session as DbSession

import models
from database import get_db

router = APIRouter(prefix="/api/accounting", tags=["Comptabilité"])


# ─── CATÉGORIES ───────────────────────────────────────────────────────────────

CATEGORIES = [
    {"id": "honoraires_conv", "label": "Honoraires conventionnés", "form2035Line": "CA", "deductible": False},
    {"id": "honoraires_hors", "label": "Honoraires hors convention", "form2035Line": "CA", "deductible": False},
    {"id": "retrocessions_recues", "label": "Rétrocessions reçues", "form2035Line": "CA", "deductible": False},
    {"id": "autres_recettes", "label": "Autres recettes", "form2035Line": "CA", "deductible": False},
    {"id": "medical_supplies", "label": "Achats matériel médical", "form2035Line": "BD", "deductible": True},
    {"id": "loyer", "label": "Loyer cabinet", "form2035Line": "BF", "deductible": True},
    {"id": "charges_sociales", "label": "Charges sociales (URSSAF, CARPIMKO)", "form2035Line": "BX", "deductible": True},
    {"id": "cotisations_pro", "label": "Cotisations professionnelles", "form2035Line": "BT", "deductible": True},
    {"id": "formation", "label": "Formation continue", "form2035Line": "BT", "deductible": True},
    {"id": "vehicule", "label": "Frais de véhicule", "form2035Line": "BJ", "deductible": True},
    {"id": "reception_deplacement", "label": "Frais de réception, déplacement", "form2035Line": "BK", "deductible": True},
    {"id": "tel_internet", "label": "Téléphone, internet", "form2035Line": "BL", "deductible": True},
    {"id": "honoraires_retrocedes", "label": "Honoraires rétrocédés", "form2035Line": "BA", "deductible": True},
    {"id": "autres", "label": "Autres dépenses", "form2035Line": "BZ", "deductible": True},
]


def _parse_date(value: str) -> date:
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Date invalide (format attendu : AAAA-MM-JJ)")


@router.get("/categories")
def get_categories():
    return CATEGORIES


# ─── DÉPENSES ─────────────────────────────────────────────────────────────────

class ExpenseCreate(BaseModel):
    date: str
    amount: float
    vendor: Optional[str] = None
    categoryId: Optional[str] = "autres"
    description: Optional[str] = None
    paymentMethod: Optional[str] = None
    isReconciled: bool = False
    bankTransactionId: Optional[str] = None


@router.post("/expenses")
def create_expense(data: ExpenseCreate, db: DbSession = Depends(get_db)):
    exp_id = str(uuid.uuid4())
    exp = models.Expense(
        id=exp_id,
        date=_parse_date(data.date),
        amount=data.amount,
        vendor=data.vendor,
        category_id=data.categoryId,
        description=data.description,
        payment_method=data.paymentMethod,
        is_reconciled=data.isReconciled,
        bank_transaction_id=data.bankTransactionId,
        created_at=datetime.utcnow(),
    )
    db.add(exp)
    db.commit()
    return {"id": exp_id}


@router.get("/expenses")
def list_expenses(
    db: DbSession = Depends(get_db),
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
):
    q = db.query(models.Expense)
    if year:
        q = q.filter(extract("year", models.Expense.date) == year)
    if month:
        q = q.filter(extract("month", models.Expense.date) == month)
    items = q.order_by(models.Expense.date.desc()).all()
    return [_serialize_expense(e) for e in items]


@router.put("/expenses/{exp_id}")
def update_expense(exp_id: str, data: ExpenseCreate, db: DbSession = Depends(get_db)):
    exp = db.query(models.Expense).filter(models.Expense.id == exp_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Dépense introuvable")
    exp.date = _parse_date(data.date)
    exp.amount = data.amount
    exp.vendor = data.vendor
    exp.category_id = data.categoryId
    exp.description = data.description
    exp.payment_method = data.paymentMethod
    exp.is_reconciled = data.isReconciled
    db.commit()
    return {"ok": True}


@router.delete("/expenses/{exp_id}")
def delete_expense(exp_id: str, db: DbSession = Depends(get_db)):
    exp = db.query(models.Expense).filter(models.Expense.id == exp_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Dépense introuvable")
    db.delete(exp)
    db.commit()
    return {"ok": True}


# ─── IMMOBILISATIONS & AMORTISSEMENTS ─────────────────────────────────────────

DUREES_DEFAUT = [
    {"id": "materiel_medical", "label": "Matériel médical / podologie", "duree": 7},
    {"id": "informatique", "label": "Informatique (ordinateur, tablette)", "duree": 3},
    {"id": "logiciel", "label": "Logiciel", "duree": 3},
    {"id": "mobilier", "label": "Mobilier de cabinet", "duree": 10},
    {"id": "agencement", "label": "Agencements, installations", "duree": 10},
    {"id": "vehicule", "label": "Véhicule professionnel", "duree": 5},
    {"id": "autre", "label": "Autre", "duree": 5},
]


def _prorata_premiere_annee(d: date) -> float:
    """Fraction amortissable la 1ʳᵉ année (linéaire, prorata temporis base 360, mois de 30 j)."""
    jour = min(d.day, 30)
    jours_restants = (12 - d.month) * 30 + (31 - jour)
    return jours_restants / 360.0


def _plan_amortissement(montant: float, duree: int, d: date) -> list[dict]:
    """Plan d'amortissement linéaire, prorata temporis la 1ʳᵉ année, solde la dernière."""
    if not duree or duree <= 0 or not montant or montant <= 0:
        return []
    annuite = montant * (1.0 / duree)
    prorata = _prorata_premiere_annee(d)
    rows: list[dict] = []
    cumul = 0.0
    annee = d.year
    premiere = True
    while montant - cumul > 0.005 and len(rows) < duree + 2:
        dot = annuite * prorata if premiere else annuite
        dot = min(dot, montant - cumul)  # solde exact la dernière année
        premiere = False
        cumul += dot
        rows.append({
            "annee": annee,
            "dotation": round(dot, 2),
            "cumul": round(cumul, 2),
            "vnc": round(max(montant - cumul, 0.0), 2),
        })
        annee += 1
    return rows


def _dotation_annee(immo: "models.Immobilisation", year: int) -> float:
    for row in _plan_amortissement(immo.montant, immo.duree_annees, immo.date_acquisition):
        if row["annee"] == year:
            return row["dotation"]
    return 0.0


def _serialize_immo(i: "models.Immobilisation", ref_year: int) -> dict:
    plan = _plan_amortissement(i.montant, i.duree_annees, i.date_acquisition)
    cumul_a_date = sum(r["dotation"] for r in plan if r["annee"] <= ref_year)
    dotation_ref = next((r["dotation"] for r in plan if r["annee"] == ref_year), 0.0)
    return {
        "id": i.id,
        "designation": i.designation,
        "dateAcquisition": str(i.date_acquisition),
        "montant": round(i.montant, 2),
        "dureeAnnees": i.duree_annees,
        "categorie": i.categorie,
        "note": i.note,
        "tauxPct": round(100.0 / i.duree_annees, 2) if i.duree_annees else 0,
        "dotationAnnee": round(dotation_ref, 2),
        "cumulAmorti": round(min(cumul_a_date, i.montant), 2),
        "vnc": round(max(i.montant - cumul_a_date, 0.0), 2),
        "plan": plan,
    }


class ImmobilisationCreate(BaseModel):
    designation: str
    dateAcquisition: str
    montant: float
    dureeAnnees: int
    categorie: Optional[str] = None
    note: Optional[str] = None


@router.get("/immobilisations/durees")
def get_durees():
    return DUREES_DEFAUT


@router.post("/immobilisations")
def create_immobilisation(data: ImmobilisationCreate, db: DbSession = Depends(get_db)):
    if data.montant <= 0:
        raise HTTPException(status_code=400, detail="Le montant doit être positif")
    if data.dureeAnnees <= 0:
        raise HTTPException(status_code=400, detail="La durée doit être d'au moins 1 an")
    immo_id = str(uuid.uuid4())
    immo = models.Immobilisation(
        id=immo_id,
        designation=data.designation,
        date_acquisition=_parse_date(data.dateAcquisition),
        montant=data.montant,
        duree_annees=data.dureeAnnees,
        categorie=data.categorie,
        note=data.note,
        created_at=datetime.utcnow(),
    )
    db.add(immo)
    db.commit()
    return {"id": immo_id}


@router.get("/immobilisations")
def list_immobilisations(db: DbSession = Depends(get_db), year: Optional[int] = Query(None)):
    items = (
        db.query(models.Immobilisation)
        .order_by(models.Immobilisation.date_acquisition.desc())
        .all()
    )
    ref_year = year or datetime.utcnow().year
    return [_serialize_immo(i, ref_year) for i in items]


@router.delete("/immobilisations/{immo_id}")
def delete_immobilisation(immo_id: str, db: DbSession = Depends(get_db)):
    immo = db.query(models.Immobilisation).filter(models.Immobilisation.id == immo_id).first()
    if not immo:
        raise HTTPException(status_code=404, detail="Immobilisation introuvable")
    db.delete(immo)
    db.commit()
    return {"ok": True}


# ─── RAPPORT ANNUEL 2035 ──────────────────────────────────────────────────────

@router.get("/report/{year}")
def get_annual_report(year: int, db: DbSession = Depends(get_db)):
    # Recettes depuis les soins payés
    from sqlalchemy import and_
    import models as m

    soins = (
        db.query(m.Soin)
        .join(m.Session, m.Soin.session_id == m.Session.id)
        .filter(
            extract("year", m.Session.date) == year,
            m.Soin.statut == "fait",
        )
        .all()
    )

    total_recettes = 0.0
    recettes_by_cat: dict[str, float] = {
        "honoraires_conv": 0.0,
        "honoraires_hors": 0.0,
        "retrocessions_recues": 0.0,
        "autres_recettes": 0.0,
    }

    for s in soins:
        montant = s.montant_total or s.montant or 0.0
        if s.paye or s.tiers_payant_am or s.tiers_payant_mutuelle:
            total_recettes += montant
            if s.code_acte in ("SP", "SP2", "SPD", "OP", "OP2"):
                recettes_by_cat["honoraires_conv"] += montant
            else:
                recettes_by_cat["autres_recettes"] += montant

    # Dépenses
    expenses = (
        db.query(m.Expense)
        .filter(extract("year", m.Expense.date) == year)
        .all()
    )

    total_depenses = 0.0
    depenses_by_cat: dict[str, float] = {}
    for e in expenses:
        total_depenses += e.amount
        cat = e.category_id or "autres"
        depenses_by_cat[cat] = depenses_by_cat.get(cat, 0.0) + e.amount

    # Dotation aux amortissements de l'année (ligne 2035-B "BK/dotations")
    immos = db.query(m.Immobilisation).all()
    total_amortissements = round(sum(_dotation_annee(i, year) for i in immos), 2)

    resultat = total_recettes - total_depenses - total_amortissements

    # Seuils 2026 micro-BNC
    seuil_micro_bnc = 77700.0
    seuil_tva = 36800.0
    alerts = []
    if total_recettes >= seuil_tva:
        alerts.append(f"Recettes dépassent {seuil_tva:,.0f} € → bascule TVA possible")
    if total_recettes >= seuil_micro_bnc:
        alerts.append(f"Recettes dépassent {seuil_micro_bnc:,.0f} € → déclaration contrôlée obligatoire")

    cat_map = {c["id"]: c["label"] for c in CATEGORIES}

    return {
        "year": year,
        "recettes": {
            "total": round(total_recettes, 2),
            "byCategory": {cat_map.get(k, k): round(v, 2) for k, v in recettes_by_cat.items() if v > 0},
        },
        "depenses": {
            "total": round(total_depenses, 2),
            "byCategory": {cat_map.get(k, k): round(v, 2) for k, v in depenses_by_cat.items()},
        },
        "amortissements": {"total": total_amortissements},
        "resultatEstime": round(resultat, 2),
        "alerts": alerts,
        "legalNotice": (
            "Ce document est un état préparatoire généré automatiquement par BioLens à partir des données "
            "saisies par l'utilisateur. Il ne constitue pas une déclaration fiscale officielle et doit être "
            "vérifié, complété et validé par un expert-comptable avant tout dépôt auprès de l'administration "
            "fiscale. BioLens et son éditeur déclinent toute responsabilité sur les déclarations effectuées "
            "à partir de ce document."
        ),
    }


# ─── COTISATIONS SOCIALES (URSSAF + CARPIMKO) ─────────────────────────────────
# Estimation pour un pédicure-podologue conventionné (PAMC). Taux/PASS indicatifs
# 2025, révisés chaque année — à vérifier auprès de l'URSSAF et de la CARPIMKO.

PASS_ANNUEL = 47100.0  # Plafond annuel de la Sécurité sociale 2025


def _benefice_year(db: DbSession, year: int) -> float:
    """Bénéfice BNC de l'année = recettes encaissées − dépenses − amortissements."""
    import models as m

    soins = (
        db.query(m.Soin)
        .join(m.Session, m.Soin.session_id == m.Session.id)
        .filter(extract("year", m.Session.date) == year, m.Soin.statut == "fait")
        .all()
    )
    recettes = 0.0
    for s in soins:
        montant = s.montant_total or s.montant or 0.0
        if s.paye or s.tiers_payant_am or s.tiers_payant_mutuelle:
            recettes += montant

    depenses = sum(
        e.amount for e in db.query(m.Expense).filter(extract("year", m.Expense.date) == year).all()
    )
    amortissements = sum(_dotation_annee(i, year) for i in db.query(m.Immobilisation).all())
    return round(recettes - depenses - amortissements, 2)


def _compute_cotisations(benefice: float) -> tuple[list[dict], float]:
    b = max(benefice, 0.0)
    p = PASS_ANNUEL
    comps: list[dict] = []

    def add(label, taux, montant, note=""):
        comps.append({"label": label, "taux": taux, "montant": round(montant, 2), "note": note})

    # Retraite de base (CNAVPL)
    add("Retraite de base (CNAVPL)", "8,23 % ≤ 1 PASS + 1,87 % ≤ 5 PASS",
        min(b, p) * 0.0823 + min(b, 5 * p) * 0.0187)
    # Retraite complémentaire (CARPIMKO)
    add("Retraite complémentaire (CARPIMKO)", "≈ 7 % (plafonné)", min(b, 4 * p) * 0.07,
        "Barème à paliers CARPIMKO — montant indicatif")
    # ASV — régime des praticiens conventionnés (part CPAM déduite)
    add("ASV (praticien conventionné)", "≈ 0,30 % (2/3 pris en charge par la CPAM)", b * 0.003)
    # Invalidité-décès (forfait)
    add("Invalidité-décès (forfait)", "forfait", 760.0, "Classe selon revenu")
    # Maladie-maternité (PAMC)
    add("Maladie-maternité (PAMC)", "≈ 0,10 %", b * 0.001, "Largement prise en charge pour le conventionné")
    # Allocations familiales (0 % sous 110 % du PASS)
    if b <= 1.1 * p:
        af = 0.0
    elif b >= 1.4 * p:
        af = b * 0.031
    else:
        af = b * 0.031 * (b - 1.1 * p) / (0.3 * p)
    add("Allocations familiales", "0 % → 3,10 % selon revenu", af)
    # CSG-CRDS
    add("CSG-CRDS", "9,70 %", b * 0.097, "Non déductible en partie")
    # Formation professionnelle (CFP)
    add("Formation professionnelle (CFP)", "0,25 % du PASS", p * 0.0025)

    total = round(sum(c["montant"] for c in comps), 2)
    return comps, total


@router.get("/cotisations/{year}")
def get_cotisations(year: int, revenu: Optional[float] = Query(None), db: DbSession = Depends(get_db)):
    benefice = revenu if revenu is not None else _benefice_year(db, year)
    comps, total = _compute_cotisations(benefice)
    taux_global = round(total / benefice, 4) if benefice and benefice > 0 else 0.0
    return {
        "year": year,
        "benefice": round(benefice, 2),
        "passAnnuel": PASS_ANNUEL,
        "composants": comps,
        "total": total,
        "tauxGlobal": taux_global,
        "notice": (
            "Estimation indicative pour un pédicure-podologue conventionné (PAMC), "
            "taux et PASS 2025. Les régimes CARPIMKO (complémentaire, ASV, invalidité-décès) "
            "comportent des forfaits et paliers officiels à vérifier auprès de l'URSSAF et de la CARPIMKO."
        ),
    }


def _serialize_expense(e: models.Expense) -> dict:
    return {
        "id": e.id,
        "date": str(e.date),
        "amount": e.amount,
        "vendor": e.vendor,
        "categoryId": e.category_id,
        "description": e.description,
        "paymentMethod": e.payment_method,
        "isReconciled": e.is_reconciled,
        "bankTransactionId": e.bank_transaction_id,
        "createdAt": e.created_at.isoformat() + "Z" if e.created_at else None,
    }
