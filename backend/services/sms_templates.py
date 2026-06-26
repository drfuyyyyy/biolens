from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from enum import Enum
from typing import Optional


class TemplateType(str, Enum):
    RAPPEL_RDV = "rappel_rdv"
    RAPPEL_RDV_DOMICILE = "rappel_rdv_domicile"
    RAPPEL_RDV_DIABETE = "rappel_rdv_diabete"
    FACTURE = "facture"
    IMPAYE = "impaye"
    IMPAYE_RELANCE = "impaye_relance"
    ORDONNANCE = "ordonnance"
    PREMIER_RDV = "premier_rdv"
    REMERCIEMENT = "remerciement"


@dataclass
class PatientContext:
    prenom: str
    telephone: str
    est_diabetique: bool
    est_premier_rdv: bool
    montant_impaye: Optional[float]
    nb_relances_impaye: int
    rdv_date: Optional[datetime]
    rdv_lieu: Optional[str]
    rdv_cabinet: Optional[str]
    tel_cabinet: str
    ordonnance_expire_dans_jours: Optional[int] = None


def detect_template(ctx: PatientContext) -> TemplateType:
    if ctx.montant_impaye and ctx.montant_impaye > 0:
        return TemplateType.IMPAYE_RELANCE if ctx.nb_relances_impaye >= 1 else TemplateType.IMPAYE
    if ctx.ordonnance_expire_dans_jours is not None and ctx.ordonnance_expire_dans_jours <= 14:
        return TemplateType.ORDONNANCE
    if ctx.est_premier_rdv:
        return TemplateType.PREMIER_RDV
    if ctx.rdv_date:
        if ctx.est_diabetique:
            return TemplateType.RAPPEL_RDV_DIABETE
        if ctx.rdv_lieu == "domicile":
            return TemplateType.RAPPEL_RDV_DOMICILE
        return TemplateType.RAPPEL_RDV
    return TemplateType.FACTURE


def _fmt_date(value: Optional[datetime]) -> str:
    if value is None:
        return "prochainement"
    jours = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
    mois = ["jan", "fev", "mars", "avr", "mai", "juin", "juil", "aout", "sep", "oct", "nov", "dec"]
    heure = value.strftime("%Hh%M")
    return f"{jours[value.weekday()]} {value.day} {mois[value.month - 1]} a {heure}"


def _fmt_montant(value: Optional[float]) -> str:
    return f"{(value or 0):.2f}EUR".replace(".", ",")


def _shorten(message: str) -> str:
    normalized = " ".join(message.split())
    if len(normalized) <= 160:
        return normalized
    return normalized[:157].rstrip() + "..."


def generate_message(ctx: PatientContext, template: Optional[TemplateType] = None) -> str:
    selected = template or detect_template(ctx)
    prenom = ctx.prenom or "Madame, Monsieur"
    cabinet = ctx.rdv_cabinet or "cabinet"
    date_str = _fmt_date(ctx.rdv_date)
    tel = ctx.tel_cabinet

    templates = {
        TemplateType.RAPPEL_RDV: (
            f"Bonjour {prenom}, RDV podologie {date_str} au cabinet {cabinet}. "
            f"Annulation : {tel}. A bientot !"
        ),
        TemplateType.RAPPEL_RDV_DOMICILE: (
            f"Bonjour {prenom}, RDV podologie {date_str} a votre domicile. "
            f"En cas d'empechement : {tel}. A demain !"
        ),
        TemplateType.RAPPEL_RDV_DIABETE: (
            f"Bonjour {prenom}, rappel RDV podologie {date_str} cabinet {cabinet}. "
            f"Pensez a vos resultats glycemiques. {tel}"
        ),
        TemplateType.PREMIER_RDV: (
            f"Bonjour {prenom}, bienvenue ! Votre 1er RDV podologie est {date_str} "
            f"au cabinet {cabinet}. Prevoyez 45 min. {tel}"
        ),
        TemplateType.IMPAYE: (
            f"Bonjour {prenom}, un reglement de {_fmt_montant(ctx.montant_impaye)} reste en attente. "
            f"Merci de le regler lors de votre prochain RDV. {tel}"
        ),
        TemplateType.IMPAYE_RELANCE: (
            f"Bonjour {prenom}, nous vous relancons pour un solde de {_fmt_montant(ctx.montant_impaye)} "
            f"toujours impaye. Merci de nous contacter : {tel}"
        ),
        TemplateType.ORDONNANCE: (
            f"Bonjour {prenom}, votre ordonnance podologique expire dans "
            f"{ctx.ordonnance_expire_dans_jours or 0}j. Pensez a la renouveler avant votre prochain RDV. {tel}"
        ),
        TemplateType.FACTURE: (
            f"Bonjour {prenom}, votre facture podologie est disponible. Contact : {tel}"
        ),
        TemplateType.REMERCIEMENT: (
            f"Bonjour {prenom}, merci pour votre visite ! N'hesitez pas a reprendre RDV si besoin. {tel}"
        ),
    }
    return _shorten(templates[selected])
