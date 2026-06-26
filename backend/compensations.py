"""
Logique des chaînes de compensation
Basée sur la hiérarchie clinique d'Avagnina/Schmidt/Benguerbi
et les travaux de Mesquida sur la posturologie
"""

from normes_cliniques import HIERARCHIE_COMPENSATIONS, interpreter_mesure


def analyser_compensations(mesures: dict) -> dict:
    """
    Analyse les compensations posturales selon la hiérarchie clinique.

    mesures : dict contenant les valeurs mesurées, ex:
    {
        "dorsiflexion_cheville_g": 8,
        "dorsiflexion_cheville_d": 12,
        "valgus_calcaneen_g": 7,
        "valgus_calcaneen_d": 4,
        "horizontalite_epaules": 4.2,
        "horizontalite_bassin": 5.1,
        "valgus_genou_g": 8,
        ...
    }
    """

    compensations_detectees = []
    alertes_prioritaires = []
    score_global = 100  # On part de 100 et on déduit

    # ── RANG 1 : ÉQUIN ──────────────────────────────────────────────────────
    for cote in ["g", "d"]:
        cle = f"dorsiflexion_cheville_{cote}"
        if cle in mesures:
            interpretation = interpreter_mesure("dorsiflexion_cheville", mesures[cle])
            if interpretation["statut"] == "pathologique":
                alertes_prioritaires.append({
                    "rang": 1,
                    "zone": f"cheville_{cote.upper()}",
                    "type": "équin",
                    "severite": "significant",
                    "valeur": mesures[cle],
                    "message": interpretation["message"],
                    "compensations_attendues": [
                        "Pronation sous-astragalienne compensatrice",
                        "Ouverture de l'angle de marche",
                        "Hyperlordose lombaire compensatrice possible"
                    ]
                })
                score_global -= 20

    # ── RANG 2 : AVANT-PIED ─────────────────────────────────────────────────
    # Valgus genou (signe indirect avant-pied varus compensé)
    for cote in ["g", "d"]:
        cle = f"valgus_genou_{cote}"
        if cle in mesures:
            interp = interpreter_mesure("valgus_genou", mesures[cle])
            if interp["statut"] != "normal":
                compensations_detectees.append({
                    "rang": 2,
                    "zone": f"genou_{cote.upper()}",
                    "type": "valgus_genou",
                    "severite": interp.get("severite", "mild"),
                    "valeur": mesures[cle],
                    "message": interp["message"],
                    "chaine": "Valgus genou → pronation sous-astragalienne → bascule pelvienne",
                    "lien_causal": "avant_pied_varus_compensé"
                })
                score_global -= 10 if interp["severite"] == "mild" else 15

    # ── RANG 3 : ARRIÈRE-PIED ───────────────────────────────────────────────
    for cote in ["g", "d"]:
        cle = f"valgus_calcaneen_{cote}"
        if cle in mesures:
            interp = interpreter_mesure("valgus_calcaneen", mesures[cle])
            if interp["statut"] != "normal":
                compensations_detectees.append({
                    "rang": 3,
                    "zone": f"calcaneum_{cote.upper()}",
                    "type": "arriere_pied_valgus",
                    "severite": interp.get("severite", "mild"),
                    "valeur": mesures[cle],
                    "message": interp["message"],
                    "chaine": "Arrière-pied valgus → rotation interne genou → chute bassin frontal",
                    "lien_causal": "arriere_pied_valgus"
                })
                score_global -= 8 if interp["severite"] == "mild" else 12

    # ── ASYMÉTRIES GLOBALES ──────────────────────────────────────────────────
    if "horizontalite_epaules" in mesures:
        interp = interpreter_mesure("horizontalite_epaules", mesures["horizontalite_epaules"])
        if interp["statut"] != "normal":
            compensations_detectees.append({
                "rang": 4,
                "zone": "épaules",
                "type": "asymétrie_scapulaire",
                "severite": interp.get("severite", "mild"),
                "valeur": mesures["horizontalite_epaules"],
                "message": interp["message"],
                "chaine": "Asymétrie épaules → scoliose fonctionnelle → déséquilibre cervical"
            })
            score_global -= 8

    if "horizontalite_bassin" in mesures:
        interp = interpreter_mesure("horizontalite_bassin", mesures["horizontalite_bassin"])
        if interp["statut"] != "normal":
            compensations_detectees.append({
                "rang": 3,
                "zone": "bassin",
                "type": "bascule_pelvienne",
                "severite": interp.get("severite", "mild"),
                "valeur": mesures["horizontalite_bassin"],
                "message": interp["message"],
                "chaine": "Bascule bassin → inégalité fonctionnelle membres inférieurs → compensation rachidienne"
            })
            score_global -= 10

    # ── SCORE FINAL ─────────────────────────────────────────────────────────
    score_global = max(0, score_global)

    # Déterminer la stratégie posturale globale
    strategie = _determiner_strategie(mesures, compensations_detectees)

    return {
        "score_compensation": score_global,
        "alertes_prioritaires": alertes_prioritaires,
        "compensations_detectees": sorted(
            compensations_detectees, key=lambda x: x["rang"]
        ),
        "nombre_compensations": len(compensations_detectees) + len(alertes_prioritaires),
        "strategie_posturale": strategie,
        "interpretation_globale": _interpreter_score(score_global)
    }


def _determiner_strategie(mesures: dict, compensations: list) -> dict:
    """
    Détermine la stratégie posturale globale du patient.
    Basé sur Mesquida — posturologie et posturoception.
    """
    zones_touchees = [c["zone"] for c in compensations]
    types = [c["type"] for c in compensations]

    if "bascule_pelvienne" in types and "valgus_genou" in types:
        return {
            "type": "descendante",
            "description": "Chaîne descendante — origine probable au niveau du bassin ou membres inférieurs",
            "probabilite": 0.78
        }
    elif "asymétrie_scapulaire" in types:
        return {
            "type": "ascendante",
            "description": "Chaîne ascendante — origine probable podologique remontant vers le rachis",
            "probabilite": 0.65
        }
    elif "équin" in types:
        return {
            "type": "équin_compensation",
            "description": "Stratégie de compensation d'équin — hyperactivité des fléchisseurs plantaires",
            "probabilite": 0.85
        }
    else:
        return {
            "type": "mixte",
            "description": "Stratégie mixte — compensations multi-niveaux sans dominante claire",
            "probabilite": 0.55
        }


def _interpreter_score(score: int) -> str:
    if score >= 85:
        return "Bonne stabilité posturale — compensations minimes ou absentes"
    elif score >= 70:
        return "Stabilité posturale acceptable — quelques compensations à surveiller"
    elif score >= 55:
        return "Compensations modérées — traitement orthétique recommandé"
    elif score >= 40:
        return "Compensations importantes — bilan complet recommandé (radio, bilan musculaire)"
    else:
        return "Compensations sévères — prise en charge pluridisciplinaire urgente"


def generer_recommandations(analyse: dict) -> list:
    """
    Génère des recommandations thérapeutiques basées sur l'analyse.
    Sources : Bernascon kinésiologie, Smekens orthèses.
    """
    recommandations = []

    for alerte in analyse.get("alertes_prioritaires", []):
        if alerte["type"] == "équin":
            recommandations.append({
                "priorite": "haute",
                "type": "orthétique",
                "texte": "Relevé de talon bilatéral recommandé — corriger le déficit de dorsiflexion avant toute autre correction orthétique (Smekens)"
            })
            recommandations.append({
                "priorite": "haute",
                "type": "kinésithérapie",
                "texte": "Étirements du triceps sural et mobilisation de l'articulation talocrurale (Bernascon — tests péroniers)"
            })

    for comp in analyse.get("compensations_detectees", []):
        if comp["type"] == "valgus_genou":
            recommandations.append({
                "priorite": "moyenne",
                "type": "orthétique",
                "texte": "Élément sous-astragalien correcteur (Smekens — orthèse fonctionnelle rigide, élément médiotarsien)"
            })
        if comp["type"] == "arriere_pied_valgus":
            recommandations.append({
                "priorite": "moyenne",
                "type": "orthétique",
                "texte": "Correction intrinsèque en varus de l'arrière-pied (Smekens — posting calcanéen)"
            })
        if comp["type"] == "bascule_pelvienne":
            recommandations.append({
                "priorite": "moyenne",
                "type": "kinésithérapie",
                "texte": "Renforcement des stabilisateurs du bassin — psoas, moyen fessier (Bernascon — test psoas/rein)"
            })

    return recommandations
