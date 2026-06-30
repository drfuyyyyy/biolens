import os
import sys
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker


def _data_dir() -> Path:
    """Dossier où vit la base SQLite.

    - dev (lancement normal) : à côté du code (backend/), comportement historique ;
    - packagé (PyInstaller --onefile, ``sys.frozen``) : dossier utilisateur
      persistant (%APPDATA%/BioLens sous Windows), car le dossier d'extraction
      temporaire de PyInstaller est effacé à chaque démarrage.
    - surchargeable via ``BIOLENS_DATA_DIR``.
    """
    env = os.getenv("BIOLENS_DATA_DIR")
    if env:
        return Path(env)
    if getattr(sys, "frozen", False):
        if sys.platform == "win32":
            base = Path(os.getenv("APPDATA") or Path.home())
        elif sys.platform == "darwin":
            base = Path.home() / "Library" / "Application Support"
        else:
            base = Path(os.getenv("XDG_DATA_HOME") or (Path.home() / ".local" / "share"))
        return base / "BioLens"
    return Path(__file__).resolve().parent


DATA_DIR = _data_dir()
DATA_DIR.mkdir(parents=True, exist_ok=True)

BASE_DIR = Path(__file__).resolve().parent
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DATA_DIR / 'biolens.db'}")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
