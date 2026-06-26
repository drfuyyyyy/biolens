import pytest

from services.nir_validator import extraire_infos_nir, valider_nir


def test_nir_valide_homme():
    assert valider_nir("1 85 05 75 014 281 26") is True


def test_nir_valide_femme():
    assert valider_nir("2 85 05 75 014 281 73") is True


def test_nir_trop_court():
    assert valider_nir("185057501428126") is True
    assert valider_nir("18505750142816") is False


def test_nir_cle_incorrecte():
    assert valider_nir("185057501428100") is False


def test_nir_corse_2a_ne_leve_pas():
    try:
        valider_nir("185052A01428100")
    except Exception as exc:
        pytest.fail(f"Exception inattendue : {exc}")


def test_extraire_infos():
    assert extraire_infos_nir("185057501428168")["sexe"] == "M"
    assert extraire_infos_nir("285057501428170")["sexe"] == "F"
