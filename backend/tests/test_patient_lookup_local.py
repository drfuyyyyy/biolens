from conftest import creer_patient_test, creer_soin_test


def test_lookup_patient_local_par_nir(client, db_test):
    patient = creer_patient_test(db_test)
    patient.lieu = "domicile"
    patient.lieu_soin = "domicile"
    db_test.commit()

    response = client.post("/api/v1/patients/lookup-local", json={"nir": patient.nir})

    assert response.status_code == 200
    data = response.json()
    assert data["found"] is True
    assert data["reason"] == "nir"
    assert data["patient"]["id"] == patient.id
    assert data["suggested_lieu"] == "domicile"


def test_lookup_patient_local_par_nom_prenom_approximatif(client, db_test):
    patient = creer_patient_test(db_test)
    response = client.post("/api/v1/patients/lookup-local", json={"nom": "DUPON", "prenom": "JE"})

    assert response.status_code == 200
    data = response.json()
    assert data["found"] is True
    assert data["reason"] == "nom_prenom"
    assert data["patient"]["id"] == patient.id


def test_lookup_patient_local_renvoie_historique(client, db_test):
    soin = creer_soin_test(db_test, paye=True)

    response = client.post("/api/v1/patients/lookup-local", json={"nir": soin.patient.nir})

    assert response.status_code == 200
    data = response.json()
    assert data["found"] is True
    assert len(data["historique"]) == 1
    assert data["historique"][0]["montant"] == 30.0
