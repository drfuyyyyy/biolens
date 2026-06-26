from typing import Optional


def extract_rpps(userinfo: dict) -> Optional[str]:
    raw = userinfo.get("SubjectNameID", "")
    if raw.startswith("8") and len(raw) == 12 and raw.isdigit():
        return raw[1:]
    return None


def extract_exercice(userinfo: dict) -> Optional[dict]:
    try:
        exercices = userinfo["SubjectRefPro"]["exercices"]
        return exercices[0] if exercices else None
    except (KeyError, IndexError, TypeError):
        return None


def is_podologue(userinfo: dict) -> bool:
    exercice = extract_exercice(userinfo)
    return bool(exercice and exercice.get("codeProfession") == "50")


def extract_identity(userinfo: dict) -> dict:
    exercice = extract_exercice(userinfo) or {}
    return {
        "rpps": extract_rpps(userinfo),
        "nom": exercice.get("nomExercice") or userinfo.get("family_name"),
        "prenom": exercice.get("prenomExercice") or userinfo.get("given_name"),
        "profession": exercice.get("codeProfession"),
        "categorie": exercice.get("codeCategorieProfessionnelle"),
        "code_postal": exercice.get("codePostalCoordTravail"),
        "email": userinfo.get("email"),
        "is_podologue": is_podologue(userinfo),
    }
