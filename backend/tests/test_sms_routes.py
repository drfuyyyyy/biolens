def test_sms_status_mock_ready(client, monkeypatch):
    monkeypatch.setenv("BIOLENS_SMS_DRY_RUN", "true")
    response = client.get("/api/v1/sms/status")

    assert response.status_code == 200
    data = response.json()
    assert data["dry_run"] is True
    assert data["ready"] is True


def test_send_sms_dry_run(client, db_test, tmp_path, monkeypatch):
    from tests.conftest import creer_patient_test
    from services.sms_messages import sms_history_store

    monkeypatch.setenv("BIOLENS_SMS_DRY_RUN", "true")
    sms_history_store.file_path = tmp_path / "sms_history.json"
    patient = creer_patient_test(db_test)
    patient.tel = "0612345678"
    db_test.commit()

    response = client.post(
        "/api/v1/sms/send",
        json={"patient_id": patient.id, "message": "Bonjour, rappel de votre rendez-vous podologie."},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["dry_run"] is True
    assert data["phone_last4"] == "5678"


def test_send_sms_rejects_invalid_phone(client, db_test):
    from tests.conftest import creer_patient_test

    patient = creer_patient_test(db_test)
    patient.tel = "0320000000"
    db_test.commit()

    response = client.post(
        "/api/v1/sms/send",
        json={"patient_id": patient.id, "message": "Bonjour"},
    )

    assert response.status_code == 422
