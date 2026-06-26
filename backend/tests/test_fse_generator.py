from datetime import date
from types import SimpleNamespace

from services.fse_generator import CODES_NGAP, generer_fse


def patient(**kwargs):
    data = {
        "nir": "185057501428168",
        "nom": "DUPONT",
        "nom_naissance": "DUPONT",
        "prenom": "JEAN",
        "date_naissance": date(1985, 5, 12),
        "sexe": "M",
        "exo_ald": False,
        "css_cmu": False,
        "diabetique": False,
    }
    data.update(kwargs)
    return SimpleNamespace(**data)


def praticien():
    return SimpleNamespace(
        numero_adeli="123456789",
        numero_rpps="10012345678",
        nom="MARTIN",
        prenom="SOPHIE",
        iban="FR7630006000011234567890189",
    )


def soin(**kwargs):
    data = {
        "code_acte": "SP",
        "quantite": 1,
        "montant_total": 30.0,
        "montant_am": None,
        "montant_mutuelle": None,
        "montant_patient": None,
        "tiers_payant_am": False,
        "tiers_payant_mutuelle": False,
        "session": SimpleNamespace(date=date(2026, 5, 15)),
    }
    data.update(kwargs)
    return SimpleNamespace(**data)


def test_fse_standard():
    fse = generer_fse(soin(), patient(), praticien())
    assert fse["acte"]["code_ngap"] == "SP"
    assert fse["acte"]["montant"] == 30.0
    assert fse["patient"]["nir"] == "185057501428168"
    assert fse["praticien"]["adeli"] == "123456789"


def test_exonerations():
    assert generer_fse(soin(), patient(exo_ald=True), praticien())["acte"]["code_exoneration"] == "3"
    assert generer_fse(soin(), patient(css_cmu=True), praticien())["acte"]["code_exoneration"] == "8"
    assert generer_fse(soin(code_acte="SPD"), patient(diabetique=True), praticien())["acte"]["code_exoneration"] == "4"
    assert generer_fse(soin(), patient(), praticien())["acte"]["code_exoneration"] is None


def test_tiers_payant_et_codes():
    fse = generer_fse(soin(tiers_payant_am=True, tiers_payant_mutuelle=True), patient(), praticien())
    assert fse["prise_en_charge"]["tiers_payant_am"] is True
    assert fse["prise_en_charge"]["tiers_payant_mutuelle"] is True
    for code in ["SP", "SP2", "SPD", "OP", "OP2"]:
        assert code in CODES_NGAP
