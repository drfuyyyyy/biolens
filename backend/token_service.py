"""
Logique de gain de tokens — importable depuis n'importe quelle route
sans créer d'imports circulaires.
"""

from datetime import datetime, date
import uuid

USER_ID = "user_local"

EARN_RULES = {
    "soin_complete":       {"amount": 10, "label": "Soin réalisé"},
    "ordonnance_scannee":  {"amount": 5,  "label": "Ordonnance scannée"},
    "bilan_consulte":      {"amount": 2,  "label": "Bilan du jour consulté"},
    "forum_post":          {"amount": 3,  "label": "Publication sur le forum"},
    "forum_reply":         {"amount": 1,  "label": "Réponse sur le forum"},
    "case_post":           {"amount": 5,  "label": "Cas clinique partagé"},
    "case_correct":        {"amount": 2,  "label": "Bon diagnostic"},
}

# Plafonds quotidiens (nb d'actions récompensées / jour) pour éviter le farming.
DAILY_CAPS = {
    "forum_post": 5,
    "forum_reply": 10,
    "case_post": 8,
    "case_correct": 30,
}


def _current_balance(db) -> int:
    from sqlalchemy import func
    from models import TokenEvent
    result = db.query(func.sum(TokenEvent.delta)).filter(
        TokenEvent.user_id == USER_ID
    ).scalar()
    return int(result or 0)


def earn(db, action: str) -> int:
    """Crédite les tokens pour une action. Retourne le nouveau solde."""
    from models import TokenEvent

    rule = EARN_RULES.get(action)
    if not rule:
        return _current_balance(db)

    balance_after = _current_balance(db) + rule["amount"]
    event = TokenEvent(
        id=str(uuid.uuid4()),
        user_id=USER_ID,
        event_type="earn",
        delta=rule["amount"],
        balance_after=balance_after,
        description=rule["label"],
        created_at=datetime.utcnow(),
    )
    db.add(event)
    db.commit()
    return balance_after


def _earned_count_today(db, action: str) -> int:
    """Nombre de fois où cette action a été récompensée aujourd'hui."""
    from sqlalchemy import func
    from models import TokenEvent

    rule = EARN_RULES.get(action)
    if not rule:
        return 0
    today_start = datetime.combine(date.today(), datetime.min.time())
    return int(
        db.query(func.count(TokenEvent.id)).filter(
            TokenEvent.user_id == USER_ID,
            TokenEvent.event_type == "earn",
            TokenEvent.description == rule["label"],
            TokenEvent.created_at >= today_start,
        ).scalar() or 0
    )


def try_earn(db, action: str) -> dict:
    """
    Crédite les tokens en respectant le plafond quotidien de l'action.
    Retourne {'earned': int, 'label': str, 'balance': int} — earned=0 si plafonné/inconnu.
    """
    rule = EARN_RULES.get(action)
    if not rule:
        return {"earned": 0, "label": "", "balance": _current_balance(db)}

    cap = DAILY_CAPS.get(action)
    if cap is not None and _earned_count_today(db, action) >= cap:
        return {"earned": 0, "label": rule["label"], "balance": _current_balance(db)}

    balance = earn(db, action)
    return {"earned": rule["amount"], "label": rule["label"], "balance": balance}


def already_earned_today(db, action: str) -> bool:
    """Vérifie si cette action a déjà été récompensée aujourd'hui."""
    from models import TokenEvent

    rule = EARN_RULES.get(action)
    if not rule:
        return False

    today_start = datetime.combine(date.today(), datetime.min.time())
    existing = db.query(TokenEvent).filter(
        TokenEvent.user_id == USER_ID,
        TokenEvent.event_type == "earn",
        TokenEvent.description == rule["label"],
        TokenEvent.created_at >= today_start,
    ).first()
    return existing is not None
