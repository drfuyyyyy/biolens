"""Point d'entrée de l'exécutable autonome BioLens (PyInstaller --onefile).

Lance l'API FastAPI sur 127.0.0.1:8000, sans dépendance externe.
La base SQLite est gérée par ``database.py`` (dossier persistant %APPDATA%/BioLens
en mode packagé). Aucune clé/API externe n'est requise pour démarrer : les
fonctionnalités IA/OCR se dégradent proprement si leurs prérequis sont absents.
"""

import uvicorn

from main import app


def main() -> None:
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")


if __name__ == "__main__":
    main()
