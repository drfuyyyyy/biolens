import io
import re
from typing import Optional

import pytesseract
from PIL import Image, ImageEnhance, ImageFilter

from services.apple_vision_ocr import extraire_texte_apple_vision
from services.nir_validator import valider_nir


def extraire_nir_depuis_texte(texte: str) -> Optional[str]:
    texte_clean = re.sub(r"\s+", "", texte).upper()
    nir_match = re.search(r"\b([12]\d{4}(?:\d{2}|2A|2B)\d{8})\b", texte_clean)
    nir = nir_match.group(1) if nir_match else None
    if nir and valider_nir(nir):
        return nir

    normalized = (
        texte.upper()
        .replace("O", "0")
        .replace("Q", "0")
        .replace("I", "1")
        .replace("L", "1")
        .replace("|", "1")
        .replace("S", "5")
        .replace("B", "8")
    )
    compact = re.sub(r"[^0-9AB]", "", normalized)
    for index in range(max(0, len(compact) - 14)):
        candidate = compact[index:index + 15]
        if valider_nir(candidate):
            return candidate
    return None


def pretraiter_image(image_bytes: bytes) -> Image.Image:
    img = Image.open(io.BytesIO(image_bytes))
    img = img.convert("L")
    img = ImageEnhance.Contrast(img).enhance(2.0)
    img = img.filter(ImageFilter.SHARPEN)
    if img.width < 800:
        ratio = 800 / img.width
        img = img.resize((800, int(img.height * ratio)), Image.LANCZOS)
    return img


def extraire_donnees_carte_vitale(image_bytes: bytes) -> dict:
    texte_vision = extraire_texte_apple_vision(image_bytes)
    if texte_vision:
        nir_vision = extraire_nir_depuis_texte(texte_vision)
        if nir_vision:
            return {
                "nir": nir_vision,
                "nom": None,
                "prenom": None,
                "confiance": "haute",
                "nir_valide": True,
                "texte_brut": texte_vision,
                "moteur_ocr": "apple_vision",
            }

    try:
        img = pretraiter_image(image_bytes)
        texte = pytesseract.image_to_string(img, lang="fra+eng")
    except Exception:
        # OCR indisponible (ex. binaire Tesseract absent dans le build packagé) :
        # dégradation propre plutôt que crash.
        return {
            "nir": None, "nom": None, "prenom": None,
            "confiance": "faible", "nir_valide": False,
            "texte_brut": "", "moteur_ocr": "indisponible",
        }
    nir = extraire_nir_depuis_texte(texte)
    if not nir:
        nir = None

    nom_match = re.search(r"NOM\s*:?\s*([A-Z\-\s]{2,30})", texte, re.IGNORECASE)
    prenom_match = re.search(r"PRENOM\s*:?\s*([A-Z][A-Za-z\-\s]{1,20})", texte, re.IGNORECASE)

    nir_valide = valider_nir(nir) if nir else False
    return {
        "nir": nir,
        "nom": nom_match.group(1).strip().upper() if nom_match else None,
        "prenom": prenom_match.group(1).strip() if prenom_match else None,
        "confiance": "haute" if nir_valide else "faible",
        "nir_valide": nir_valide,
        "texte_brut": texte,
        "moteur_ocr": "tesseract",
    }
