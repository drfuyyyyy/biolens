from typing import Optional

CODES_NGAP = {
    "SP": {"libelle": "Soin Podologique", "tarif_base": 30.00},
    "SP2": {"libelle": "Soin Podologique 2eme acte", "tarif_base": 17.50},
    "SPD": {"libelle": "Soin Podologique Diabetique", "tarif_base": 30.00},
    "OP": {"libelle": "Orthese Plantaire", "tarif_base": 65.41},
    "OP2": {"libelle": "Orthese Plantaire 2eme", "tarif_base": 65.41},
}

CODES_EXONERATION = {
    "ald": "3",
    "css": "8",
    "epid": "4",
    "maternite": "2",
}


def _amount(soin, new_name: str, old_name: Optional[str] = None, default: float = 0.0) -> float:
    value = getattr(soin, new_name, None)
    if value is None and old_name:
        value = getattr(soin, old_name, None)
    return float(value if value is not None else default)


def generer_fse(soin, patient, praticien) -> dict:
    """Genere une structure FSE compatible avec le client SANTEOS sandbox."""
    code_exo = None
    if getattr(patient, "exo_ald", False):
        code_exo = CODES_EXONERATION["ald"]
    elif getattr(patient, "css_cmu", False):
        code_exo = CODES_EXONERATION["css"]
    elif getattr(patient, "diabetique", False) and soin.code_acte == "SPD":
        code_exo = CODES_EXONERATION["epid"]

    date_soin = getattr(getattr(soin, "session", None), "date", None)
    if date_soin is None:
        raise ValueError("Le soin doit etre rattache a une session datee")
    if patient.date_naissance is None:
        raise ValueError("La date de naissance patient est obligatoire pour la FSE")

    montant_total = _amount(soin, "montant_total", "montant", 0.0)
    montant_patient = _amount(soin, "montant_patient", None, montant_total)

    return {
        "version": "2.0",
        "praticien": {
            "adeli": praticien.numero_adeli,
            "rpps": praticien.numero_rpps,
            "nom": praticien.nom,
            "prenom": praticien.prenom,
            "iban": praticien.iban,
        },
        "patient": {
            "nir": patient.nir,
            "nom": patient.nom,
            "nom_naissance": patient.nom_naissance or patient.nom,
            "prenom": patient.prenom,
            "date_naissance": patient.date_naissance.isoformat(),
            "sexe": patient.sexe,
        },
        "acte": {
            "date": date_soin.isoformat(),
            "code_ngap": soin.code_acte,
            "libelle": CODES_NGAP.get(soin.code_acte, {}).get("libelle", ""),
            "quantite": soin.quantite,
            "montant": round(montant_total, 2),
            "code_exoneration": code_exo,
        },
        "prise_en_charge": {
            "tiers_payant_am": bool(getattr(soin, "tiers_payant_am", False)),
            "tiers_payant_mutuelle": bool(getattr(soin, "tiers_payant_mutuelle", False)),
            "montant_am": round(_amount(soin, "montant_am"), 2),
            "montant_mutuelle": round(_amount(soin, "montant_mutuelle"), 2),
            "montant_patient": round(montant_patient, 2),
        },
    }
