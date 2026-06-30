# Packaging Windows (.exe) — BioLens

Build d'un **installeur Windows autonome** depuis un Mac, via **GitHub Actions**
(aucune machine Windows nécessaire). Stack : **Tauri** (fenêtre + installeur NSIS)
+ **backend FastAPI** compilé en exécutable **PyInstaller** lancé en **sidecar**.

## Comment ça marche
- Tauri embarque le frontend (`dist`) et l'ouvre dans sa fenêtre.
- Au démarrage, Tauri lance `biolens-backend.exe` (sidecar) qui sert l'API sur
  `127.0.0.1:8000` ; il est **tué automatiquement** à la fermeture de l'app.
- 100 % local : aucune dépendance cloud. La base SQLite est créée dans
  `%APPDATA%\BioLens\biolens.db` (persistante entre les mises à jour).

## Prérequis (une seule fois)
1. Pousser le projet sur **GitHub** :
   ```bash
   git remote add origin https://github.com/<toi>/biolens.git
   git push -u origin main
   ```
2. Rien d'autre : le workflow utilise le `GITHUB_TOKEN` automatique.

## Produire une version
```bash
git tag v0.1.0
git push origin v0.1.0
```
→ GitHub Actions (onglet **Actions**) build l'installeur, puis crée une
**Release en brouillon** avec le `.exe` (`BioLens_0.1.0_x64-setup.exe`).
Ouvre la Release, vérifie, puis **Publish**.

(Tu peux aussi lancer le workflow à la main : Actions → *Build Windows* → *Run*.)

## Développement (Mac) — inchangé
Le packaging ne change rien au dev local :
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
| `backend/biolens-backend.spec` | Config PyInstaller (onefile) |
| `backend/database.py` | DB dans `%APPDATA%\BioLens` en packagé |
| `src-tauri/tauri.windows.conf.json` | Sidecar (`externalBin`) + cible NSIS (CI) |
| `src-tauri/src/lib.rs` | Lance/tue le sidecar |
| `.github/workflows/build-windows.yml` | Build Windows sur tag `v*` |

## Limites connues (phase de tests privés)
- **Pas de signature de code** → Windows SmartScreen affichera un avertissement
  (« Éditeur inconnu »). Normal pour des tests internes ; signer plus tard.
- **OCR (scan ordonnances / carte vitale)** : nécessite le binaire **Tesseract**,
  non inclus. Sans lui, l'OCR renvoie un résultat vide proprement (pas de crash).
  Pour l'activer : installer Tesseract sur la machine ou le bundler (TODO).
- **Fonctions IA** (conseiller, analyses) : nécessitent des clés API (Anthropic /
  Groq). Sans clés, l'app fonctionne, ces fonctions renvoient une erreur claire.

## Dépannage du 1er build
- **Le backend ne démarre pas dans l'app** : passer `console=False` → `True` dans
  `biolens-backend.spec`, re-tag, et regarder la fenêtre console.
- **`ModuleNotFoundError` au lancement de l'exe** : ajouter le module manquant
  dans `hiddenimports` du `.spec` (PyInstaller rate parfois les imports dynamiques).
- **Sidecar introuvable** : vérifier que le `.exe` est bien copié en
  `src-tauri/binaries/biolens-backend-x86_64-pc-windows-msvc.exe` (le suffixe
  *target-triple* est obligatoire pour Tauri).
