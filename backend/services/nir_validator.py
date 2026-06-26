import re
from typing import Optional


def normaliser_nir(nir: Optional[str]) -> str:
    if not nir:
        return ""
    return re.sub(r"[\s.-]", "", nir).upper()


def valider_nir(nir: Optional[str]) -> bool:
    """Valide un NIR francais de 13 caracteres plus 2 chiffres de cle."""
    clean = normaliser_nir(nir)
    if len(clean) != 15:
        return False

    base = clean[:13]
    key = clean[13:]
    if not re.fullmatch(r"[12]\d{2}\d{2}(?:\d{2}|2A|2B)\d{6}", base):
        return False
    if not key.isdigit():
        return False

    try:
        base_num = int(base.replace("2A", "19").replace("2B", "18"))
    except ValueError:
        return False

    return 97 - (base_num % 97) == int(key)


def extraire_infos_nir(nir: str) -> dict:
    clean = normaliser_nir(nir)
    if len(clean) < 13:
        raise ValueError("NIR incomplet")

    year = int(clean[1:3])
    return {
        "sexe": "M" if clean[0] == "1" else "F",
        "annee_naissance": f"19{year:02d}" if year > 24 else f"20{year:02d}",
        "mois_naissance": clean[3:5],
        "dept_naissance": clean[5:7],
        "commune": clean[7:10],
        "ordre": clean[10:13],
    }
