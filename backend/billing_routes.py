"""Facturation / déblocage des paires — intégration Stripe (préparée).

⚠️ AUCUNE clé Stripe requise pour l'instant : sans ``STRIPE_SECRET_KEY``, on
fonctionne en **mode simulation** (le déblocage est immédiat, sans paiement réel).
Dès que tu renseignes les clés dans le ``.env`` ET installes le paquet
``stripe`` (``pip install stripe``), le vrai flux Checkout s'active sans rien
changer d'autre.

Flux :
  1. POST /api/billing/checkout  → crée une session (Stripe réelle ou simulée)
  2. (Stripe réel) l'utilisateur paie sur la page Stripe, puis revient
  3. POST /api/billing/confirm   → vérifie le paiement et confirme le déblocage
  4. POST /api/billing/webhook   → (stub) confirmation asynchrone par Stripe
"""

import os
import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session as DbSession

import models
from database import get_db

router = APIRouter(prefix="/api/billing", tags=["Facturation / Stripe"])

# Tarif par défaut de déblocage d'une paire (€), surchargeable par env.
PRIX_PAIRE_EUR = int(os.getenv("PRIX_PAIRE_EUR", "39"))


def _stripe_actif() -> bool:
    """Vrai si une clé Stripe est configurée (sinon : mode simulation)."""
    return bool(os.getenv("STRIPE_SECRET_KEY"))


@router.get("/config")
def config():
    return {"stripeActif": _stripe_actif(), "prixPaire": PRIX_PAIRE_EUR, "devise": "eur"}


class CheckoutIn(BaseModel):
    consultationId: Optional[str] = None
    montant: Optional[float] = None
    label: str = "Paire de semelles BioLens"


@router.post("/checkout")
def checkout(data: CheckoutIn, db: DbSession = Depends(get_db)):
    montant = data.montant if data.montant is not None else PRIX_PAIRE_EUR
    simulation = not _stripe_actif()
    url = None
    session_id = None

    if not simulation:
        try:
            import stripe  # importé seulement si une clé existe (lib optionnelle)
            stripe.api_key = os.getenv("STRIPE_SECRET_KEY")
            base = os.getenv("APP_PUBLIC_URL", "http://localhost:5173")
            sess = stripe.checkout.Session.create(
                mode="payment",
                line_items=[{
                    "price_data": {
                        "currency": "eur",
                        "product_data": {"name": data.label},
                        "unit_amount": int(round(montant * 100)),
                    },
                    "quantity": 1,
                }],
                success_url=f"{base}/biolens-v2?paid={data.consultationId or ''}&session={{CHECKOUT_SESSION_ID}}",
                cancel_url=f"{base}/biolens-v2",
                metadata={"consultation_id": data.consultationId or ""},
            )
            session_id = sess.id
            url = sess.url
        except ImportError:
            # Le paquet `stripe` n'est pas installé → on retombe en simulation.
            simulation = True
        except Exception as e:  # erreur API Stripe
            raise HTTPException(status_code=502, detail=f"Erreur Stripe: {e}")

    if simulation:
        session_id = f"sim_{uuid.uuid4().hex[:12]}"

    db.add(models.Paiement(
        id=str(uuid.uuid4()),
        consultation_id=data.consultationId,
        montant=montant,
        devise="eur",
        mode="simulation" if simulation else "stripe",
        statut="cree",
        stripe_session_id=session_id,
        created_at=datetime.utcnow(),
    ))
    db.commit()

    return {"url": url, "sessionId": session_id, "simulation": simulation, "montant": montant}


class ConfirmIn(BaseModel):
    consultationId: Optional[str] = None
    sessionId: Optional[str] = None


@router.post("/confirm")
def confirm(data: ConfirmIn, db: DbSession = Depends(get_db)):
    paye = True

    # Stripe réel : on vérifie réellement que la session est payée.
    if _stripe_actif() and data.sessionId and not data.sessionId.startswith("sim_"):
        try:
            import stripe
            stripe.api_key = os.getenv("STRIPE_SECRET_KEY")
            sess = stripe.checkout.Session.retrieve(data.sessionId)
            paye = getattr(sess, "payment_status", None) == "paid"
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Erreur Stripe: {e}")

    if not paye:
        raise HTTPException(status_code=402, detail="Paiement non confirmé")

    if data.sessionId:
        p = db.query(models.Paiement).filter(
            models.Paiement.stripe_session_id == data.sessionId
        ).first()
        if p:
            p.statut = "paye"
            db.commit()

    return {"ok": True, "deverrouille": True}


@router.post("/webhook")
async def webhook():
    """Webhook Stripe (stub).

    À compléter quand les clés seront en place : vérifier la signature avec
    ``STRIPE_WEBHOOK_SECRET`` puis traiter l'événement ``checkout.session.completed``
    pour marquer le paiement payé côté serveur (confirmation asynchrone fiable).
    """
    # TODO: stripe.Webhook.construct_event(payload, sig_header, STRIPE_WEBHOOK_SECRET)
    return {"received": True}
