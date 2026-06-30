# -*- mode: python ; coding: utf-8 -*-
# Spec PyInstaller pour l'API BioLens en exécutable autonome (--onefile).
# Construit depuis le dossier backend/ :  pyinstaller backend/biolens-backend.spec
from PyInstaller.utils.hooks import collect_submodules, collect_all
import os
import sys

backend_dir = SPECPATH  # dossier de ce .spec (= backend/)

hiddenimports = []
# uvicorn charge ses boucles/protocoles dynamiquement → tout embarquer.
hiddenimports += collect_submodules("uvicorn")
hiddenimports += collect_submodules("anthropic")
hiddenimports += collect_submodules("groq")
hiddenimports += [
    "pytesseract", "feedparser", "qrcode", "PIL", "reportlab",
    "multipart", "email_validator",
]

datas = []
binaries = []
# Paquets « lourds » à collecter intégralement (données + binaires natifs).
for pkg in ("web3", "cv2", "numpy"):
    d, b, h = collect_all(pkg)
    datas += d
    binaries += b
    hiddenimports += h

a = Analysis(
    [os.path.join(backend_dir, "run.py")],
    pathex=[backend_dir],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    runtime_hooks=[],
    excludes=["pytest", "pytest_asyncio", "tkinter", "matplotlib"],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name="biolens-backend",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    runtime_tmpdir=None,
    # Pas de fenêtre console sous Windows ; exécutable CLI normal ailleurs (Mac).
    console=(sys.platform != "win32"),
    disable_windowed_traceback=False,
)
