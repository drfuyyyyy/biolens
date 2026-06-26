import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

# Désactive la protection par token applicatif pendant les tests : posé avant
# l'import de main (dont le load_dotenv ne surcharge pas une variable déjà définie).
os.environ["APP_TOKEN"] = ""

import models
from database import Base, get_db
from main import app


SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture()
def db_test():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_test):
    def override_get_db():
        try:
            yield db_test
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()


def creer_patient_test(db):
    import datetime as dt

    patient = models.Patient(
        nom="DUPONT",
        prenom="JEAN",
        tel="",
        adresse="",
        code_acces="",
        ville="Paris",
        lieu="cabinet",
        lieu_soin="cabinet",
        acte="soin",
        nir="185057501428168",
        date_naissance=dt.date(1985, 5, 12),
        sexe="M",
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


def creer_session_test(db):
    import datetime as dt

    session = models.Session(date=dt.date(2026, 5, 15), notes="")
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def creer_soin_test(db, paye=False):
    patient = creer_patient_test(db)
    session = creer_session_test(db)
    soin = models.Soin(
        session_id=session.id,
        patient_id=patient.id,
        statut="fait" if paye else "todo",
        paye=paye,
        montant=30.0,
        montant_total=30.0,
        code_acte="SP",
    )
    db.add(soin)
    db.commit()
    db.refresh(soin)
    return soin
