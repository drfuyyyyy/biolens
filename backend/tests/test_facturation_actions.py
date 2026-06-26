from conftest import creer_soin_test


def test_modifier_ligne_facturation(client, db_test):
    soin = creer_soin_test(db_test)
    response = client.put(
        f"/api/v1/soins/{soin.id}/facturation",
        json={
            "statut": "fait",
            "paye": True,
            "mode_paiement": "esp",
            "montant_total": 32.5,
            "montant_patient": 32.5,
            "lieu_soin": "domicile",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["statut"] == "fait"
    assert data["paye"] is True
    assert data["mode_paiement"] == "esp"
    assert data["montant_total"] == 32.5
    assert data["patient"]["lieu"] == "domicile"


def test_annuler_soin_cree_correction(client, db_test):
    soin = creer_soin_test(db_test)
    response = client.post(f"/api/v1/soins/{soin.id}/annuler", json={"motif": "erreur_test"})

    assert response.status_code == 200
    assert response.json()["statut"] == "annule"
    corrections = client.get(f"/api/v1/corrections/soin/{soin.id}").json()
    assert len(corrections) == 1
    assert corrections[0]["champ"] == "statut"
    assert corrections[0]["nouvelle_val"] == "annule"


def test_noemie_mock_accepte_fse_transmise(client, db_test):
    soin = creer_soin_test(db_test)
    soin.fse_generee = True
    soin.fse_transmise = True
    db_test.commit()

    response = client.post(
        f"/api/v1/soins/{soin.id}/noemie-mock",
        json={"accepte": True, "motif": "paiement_ok"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["fse_acceptee"] is True
    assert data["roc_statut"] == "accepte"


def test_noemie_mock_refuse_si_non_transmise(client, db_test):
    soin = creer_soin_test(db_test)
    response = client.post(f"/api/v1/soins/{soin.id}/noemie-mock", json={"accepte": True})

    assert response.status_code == 422
