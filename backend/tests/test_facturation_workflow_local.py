from psc.mock import MOCK_PSC_USERINFO
from psc.session import create_local_session


def _auth_headers():
    token = create_local_session(MOCK_PSC_USERINFO)
    return {"Authorization": f"Bearer {token}"}


def test_workflow_local_refuse_sans_session_ecps(client):
    response = client.post(
        "/api/v1/facturation/workflow-local",
        json={
            "nir": "185057501428126",
            "nom": "DUPONT",
            "prenom": "JEAN",
            "lieu_soin": "cabinet",
            "date_soin": "2026-05-19",
        },
    )

    assert response.status_code == 401


def test_workflow_local_cree_patient_soin_et_fse_cabinet(client):
    response = client.post(
        "/api/v1/facturation/workflow-local",
        headers=_auth_headers(),
        json={
            "nir": "185057501428126",
            "nom": "DUPONT",
            "prenom": "JEAN",
            "lieu_soin": "cabinet",
            "date_soin": "2026-05-19",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["patient_created"] is True
    assert data["soin_created"] is True
    assert data["patient"]["nir_certifie"] is True
    assert data["patient"]["acte"] == "pod"
    assert data["patient"]["lieu"] == "cabinet"
    assert data["soin"]["montant_total"] == 30.0
    assert data["soin"]["fse_generee"] is True
    assert data["praticien"]["nom"] == "MURGIA"
    assert data["workflow"]["psc"] == "mock_valide"


def test_workflow_local_reutilise_patient_soin_et_applique_domicile(client):
    payload = {
        "nir": "185057501428126",
        "nom": "DUPONT",
        "prenom": "JEAN",
        "lieu_soin": "domicile",
        "date_soin": "2026-05-19",
    }

    first = client.post("/api/v1/facturation/workflow-local", headers=_auth_headers(), json=payload)
    second = client.post("/api/v1/facturation/workflow-local", headers=_auth_headers(), json=payload)

    assert first.status_code == 200
    assert second.status_code == 200
    first_data = first.json()
    second_data = second.json()
    assert first_data["soin"]["id"] == second_data["soin"]["id"]
    assert second_data["patient_created"] is False
    assert second_data["soin_created"] is False
    assert second_data["soin"]["montant_total"] == 32.5
