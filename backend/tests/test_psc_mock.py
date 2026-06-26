from fastapi.testclient import TestClient

from main import app


client = TestClient(app)


def test_psc_mock_login_and_me(monkeypatch):
    monkeypatch.setenv("PSC_MODE", "mock")
    response = client.get("/auth/login")

    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "mock"
    assert data["token"]

    me = client.get("/auth/me", headers={"Authorization": f"Bearer {data['token']}"})
    assert me.status_code == 200
    identity = me.json()
    assert identity["rpps"] == "99700218896"
    assert identity["nom"] == "MURGIA"
    assert identity["prenom"] == "ALESSIO"


def test_psc_me_requires_bearer():
    response = client.get("/auth/me")

    assert response.status_code == 401
