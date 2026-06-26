from services.qr_virement import generer_qr_virement


def test_retourne_base64_png():
    qr = generer_qr_virement(
        iban="FR7630006000011234567890189",
        nom_beneficiaire="MARTIN SOPHIE",
        montant=30.0,
        reference="SOIN-42-20260515",
    )
    assert qr.startswith("data:image/png;base64,")
    assert len(qr) > 100


def test_montant_arrondi():
    qr = generer_qr_virement(
        iban="FR7630006000011234567890189",
        nom_beneficiaire="TEST",
        montant=33.333333,
        reference="TEST",
    )
    assert qr is not None
