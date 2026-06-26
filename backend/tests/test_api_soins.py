from conftest import creer_patient_test, creer_session_test, creer_soin_test


def test_creer_soin(client, db_test):
    patient = creer_patient_test(db_test)
    session = creer_session_test(db_test)

    response = client.post(
        f"/api/v1/soins/session/{session.date}",
        json={"patient_id": patient.id, "code_acte": "SP", "montant_total": 30.0},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["code_acte"] == "SP"
    assert data["statut"] == "todo"
    assert data["fse_generee"] is False


def test_creer_soin_pod_domicile_tarif_32_5(client, db_test):
    patient = creer_patient_test(db_test)
    patient.acte = "pod"
    patient.lieu = "domicile"
    db_test.commit()
    session = creer_session_test(db_test)

    response = client.post(f"/api/v1/soins/session/{session.date}", json={"patient_id": patient.id})

    assert response.status_code == 201
    assert response.json()["montant"] == 32.5
    assert response.json()["montant_total"] == 32.5


def test_creer_soin_pod_cabinet_tarif_30(client, db_test):
    patient = creer_patient_test(db_test)
    patient.acte = "pod"
    patient.lieu = "cabinet"
    db_test.commit()
    session = creer_session_test(db_test)

    response = client.post(f"/api/v1/soins/session/{session.date}", json={"patient_id": patient.id})

    assert response.status_code == 201
    assert response.json()["montant"] == 30.0
    assert response.json()["montant_total"] == 30.0


def test_modifier_statut(client, db_test):
    soin = creer_soin_test(db_test)
    response = client.put(f"/api/v1/soins/{soin.id}", json={"statut": "fait"})
    assert response.status_code == 200
    assert response.json()["statut"] == "fait"


def test_correction_obligatoire_si_paye(client, db_test):
    soin = creer_soin_test(db_test, paye=True)
    response = client.put(f"/api/v1/soins/{soin.id}", json={"montant_total": 35.0})
    assert response.status_code == 422


def test_correction_avec_motif(client, db_test):
    soin = creer_soin_test(db_test, paye=True)
    response = client.put(
        f"/api/v1/soins/{soin.id}",
        json={"montant_total": 35.0, "motif_correction": "erreur_saisie"},
    )
    assert response.status_code == 200

    corrections = client.get(f"/api/v1/corrections/soin/{soin.id}").json()
    assert len(corrections) == 1
    assert corrections[0]["champ"] == "montant_total"
    assert corrections[0]["ancienne_val"] == "30.0"
    assert corrections[0]["nouvelle_val"] == "35.0"


def test_qr_virement(client, db_test):
    soin = creer_soin_test(db_test)
    response = client.get(f"/api/v1/soins/{soin.id}/qr-virement")
    assert response.status_code == 200
    data = response.json()
    assert data["qr_code"].startswith("data:image/png;base64,")
    assert "montant" in data
    assert "reference" in data
