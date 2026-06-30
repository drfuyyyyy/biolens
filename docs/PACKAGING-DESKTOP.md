# Packaging desktop (Windows .exe + macOS .dmg) — BioLens

Build d'**installeurs desktop autonomes** depuis un Mac, via **GitHub Actions**
(aucune machine Windows nécessaire). Stack : **Tauri** (fenêtre + installeur)
+ **backend FastAPI** compilé en exécutable **PyInstaller** lancé en **sidecar**.

Un seul tag de version produit **les deux** installeurs (Windows + Mac).

## Comment ça marche
- Tauri embarque le frontend (`dist`) et l'ouvre dans sa fenêtre.
- Au démarrage, Tauri lance le sidecar `biolens-backend` qui sert l'API sur
  `127.0.0.1:8000` ; il est **tué automatiquement** à la fermeture de l'app.
- 100 % local : aucune dépendance cloud. La base SQLite est persistante :
  - Windows : `%APPDATA%\BioLens\biolens.db`
  - macOS : `~/Library/Application Support/BioLens/biolens.db`

## Prérequis (une seule fois)
Pousser le projet sur **GitHub** (le workflow utilise le `GITHUB_TOKEN` automatique).

## Produire une version
```bash
git tag v0.1.0
git push origin v0.1.0
```
→ GitHub Actions (onglet **Actions**) build les 2 installeurs en parallèle, puis
les publie dans une **Release en brouillon** :
- `BioLens_0.1.0_x64-setup.exe` (Windows)
- `BioLens_0.1.0_x64.dmg` (macOS)

Ouvre la Release, vérifie, puis **Publish**.

## Développement (Mac) — inchangé
```bash
# backend
cd backend && .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload
# frontend
npm run dev
```
En `tauri dev` (Mac), le sidecar n'est PAS lancé (lance le backend à la main).

## Fichiers clés
| Fichier | Rôle |
|---|---|
| `backend/run.py` | Entrée de l'exe : lance uvicorn sur 127.0.0.1:8000 |
| `backend/biolens-backend.spec` | Config PyInstaller (onefile, multi-OS) |
| `backend/database.py` | DB dans le dossier utilisateur en packagé |
| `src-tauri/tauri.windows.conf.json` | Sidecar + cible NSIS (Windows) |
| `src-tauri/tauri.macos.conf.json` | Sidecar + cible DMG (macOS) |
| `src-tauri/src/lib.rs` | Lance/tue le sidecar |
| `.github/workflows/build-desktop.yml` | Build Windows + Mac sur tag `v*` |

## Limites connues (phase de tests privés)
- **Pas de signature de code** :
  - Windows : SmartScreen affichera « Éditeur inconnu » → *Informations
    complémentaires* → *Exécuter quand même*.
  - macOS : Gatekeeper bloquera au double-clic → faire **clic droit → Ouvrir**
    (puis *Ouvrir*) la 1re fois. Pour une diffusion sans blocage, il faut
    **signer + notariser** (compte Apple Developer, 99 €/an).
- **OCR** (scan ordonnances / carte vitale) : nécessite le binaire **Tesseract**,
  non inclus. Sans lui, l'OCR renvoie un résultat vide proprement (pas de crash).
- **Fonctions IA** : nécessitent des clés API (Anthropic / Groq). Sans clés, l'app
  fonctionne, ces fonctions renvoient une erreur claire.

## Dépannage du 1er build
- **Le backend ne démarre pas dans l'app** : passer `console=...` à `True` dans
  `biolens-backend.spec` pour voir l'erreur au démarrage.
- **`ModuleNotFoundError` au lancement de l'exe** : ajouter le module manquant
  dans `hiddenimports` du `.spec`.
- **Sidecar introuvable** : le binaire doit être copié avec le suffixe
  *target-triple* exact (`...-x86_64-pc-windows-msvc.exe` ou
  `...-x86_64-apple-darwin`).
