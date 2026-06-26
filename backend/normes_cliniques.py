"""
Normes cliniques biomécaniques
Sources :
  - Smekens J.F. — Biomécanique Podologique (VUB, 1988)
  - Goldcher A. — Podologie 6e éd. (Elsevier Masson, 2012)
  - Perrier A. — Thèse biomécanique du pied (Grenoble, 2016)
  - Avagnina/Schmidt/Benguerbi — Diagnostic sur plate-forme de pression
  - Mesquida S. — De la posturologie à la posturoception
"""

NORMES = {

    # ─── PIED & CHEVILLE ────────────────────────────────────────────────────

    "dorsiflexion_cheville": {
        "min": 10,   # En dessous = pied équin (Avagnina)
        "normal_min": 10,
        "normal_max": 20,
        "unite": "°",
        "plan": "sagittal",
        "source": "Avagnina — seuil équin < 10°"
    },

    "valgus_calcaneen": {
        "normal_min": 0,
        "normal_max": 6,   # Smekens
        "pathologique": 8,
        "unite": "°",
        "plan": "frontal",
        "source": "Smekens — valgus calcanéen normal 0° à 6°"
    },

    "angle_attaque_metatarsiens": {
        "normal_min": 17,
        "normal_max": 22,   # Goldcher
        "unite": "°",
        "plan": "sagittal",
        "source": "Goldcher — angle d'attaque métatarsiens 17° à 22°"
    },

    "sous_astragalienne_supination": {
        # Normalement 2x plus de supination que pronation (Smekens)
        "ratio_sup_pro": 2.0,
        "mobilite_totale_normale": 30,
        "unite": "°",
        "source": "Smekens — 2/3 supination, 1/3 pronation sur 30° total"
    },

    # ─── GENOU ──────────────────────────────────────────────────────────────

    "valgus_genou": {
        "normal_min": -2,
        "normal_max": 5,
        "pathologique_modere": 8,
        "pathologique_severe": 12,
        "unite": "°",
        "plan": "frontal",
        "source": "Perrier — valgus genou normes cliniques"
    },

    "varus_genou": {
        "normal_min": 0,
        "normal_max": 3,
        "pathologique": 5,
        "unite": "°",
        "plan": "frontal",
        "source": "Perrier"
    },

    # ─── HANCHE ─────────────────────────────────────────────────────────────

    "rotation_hanche": {
        "rotation_interne_min": 35,
        "rotation_interne_max": 45,   # Smekens
        "rotation_externe_min": 35,
        "rotation_externe_max": 45,
        "unite": "°",
        "source": "Smekens — hanche normale : 35° à 45° rotation interne = externe"
    },

    # ─── BASSIN ─────────────────────────────────────────────────────────────

    "horizontalite_bassin": {
        "normal_max": 3,    # Différence G/D
        "modere_max": 6,
        "severe": 8,
        "unite": "°",
        "plan": "frontal",
        "source": "Perrier / Mesquida"
    },

    "bascule_bassin_sagittal": {
        "antéversion_normale_max": 12,
        "retroversion_normale_max": 5,
        "unite": "°",
        "plan": "sagittal",
        "source": "Mesquida"
    },

    # ─── ÉPAULES ────────────────────────────────────────────────────────────

    "horizontalite_epaules": {
        "normal_max": 3,
        "modere_max": 5,
        "severe": 8,
        "unite": "°",
        "plan": "frontal",
        "source": "Mesquida — asymétrie épaules"
    },

    # ─── COLONNE ────────────────────────────────────────────────────────────

    "cyphose_dorsale": {
        "normal_min": 20,
        "normal_max": 45,
        "hypercyphose": 50,
        "unite": "°",
        "plan": "sagittal",
        "source": "Perrier / Mesquida"
    },

    "lordose_lombaire": {
        "normal_min": 30,
        "normal_max": 50,
        "unite": "°",
        "plan": "sagittal",
        "source": "Mesquida"
    },

    # ─── ANGLE DE MARCHE ────────────────────────────────────────────────────

    "angle_marche": {
        # Le pied ne tourne pas en transverse pendant l'appui (Avagnina)
        "normal_min": 5,
        "normal_max": 15,
        "unite": "°",
        "plan": "transversal",
        "source": "Avagnina — angle de marche physiologique"
    },
}


# ─── HIÉRARCHIE DES COMPENSATIONS (Avagnina) ────────────────────────────────
# Les déviations s'influencent dans cet ordre de priorité clinique

HIERARCHIE_COMPENSATIONS = [
    {
        "rang": 1,
        "zone": "équin",
        "description": "Restriction de dorsiflexion < 10° — influence prioritaire sur tout le membre inférieur",
        "signes": ["dorsiflexion_cheville < 10", "décollement talonnier précoce", "augmentation propulsion"],
        "compensations_possibles": [
            "pronation avant-pied",
            "ouverture angle de marche",
            "hyperlordose lombaire"
        ]
    },
    {
        "rang": 2,
        "zone": "avant_pied_varus_valgus",
        "description": "Déviation de l'avant-pied — instabilité des têtes métatarsiennes",
        "signes_varus": ["augmentation contact talon", "incongruence courbes arrière-pied", "durée M5 > M1"],
        "signes_valgus": ["augmentation durée M1", "congruence courbes talonnières", "latéralisation poids"],
        "compensations_possibles": [
            "pronation sous-astragalienne",
            "rotation externe hanche",
            "chute bassin frontal"
        ]
    },
    {
        "rang": 3,
        "zone": "arriere_pied_varus_valgus",
        "description": "Déviation de l'arrière-pied — causalité primaire seulement si avant-pied normal",
        "signes_valgus": ["position éversée impact", "pronation nulle", "pic talon interne fort"],
        "signes_varus": ["diminution contact talon", "pic talon externe fort", "augmentation propulsion"],
        "compensations_possibles": [
            "supination avant-pied",
            "rotation interne genou",
            "blocage sacro-iliaque"
        ]
    }
]


def interpreter_mesure(nom_mesure: str, valeur: float) -> dict:
    """
    Retourne l'interprétation clinique d'une mesure donnée.
    """
    if nom_mesure not in NORMES:
        return {"statut": "inconnu", "message": "Mesure non référencée"}

    norme = NORMES[nom_mesure]
    unite = norme.get("unite", "°")

    # Cas dorsiflexion cheville (équin)
    if nom_mesure == "dorsiflexion_cheville":
        if valeur < norme["min"]:
            return {
                "statut": "pathologique",
                "severite": "significant",
                "message": f"Équin détecté — dorsiflexion {valeur}{unite} < {norme['min']}{unite}",
                "source": norme["source"]
            }
        elif valeur <= norme["normal_max"]:
            return {"statut": "normal", "message": f"Dorsiflexion normale ({valeur}{unite})", "source": norme["source"]}
        else:
            return {"statut": "normal", "message": f"Dorsiflexion normale ({valeur}{unite})", "source": norme["source"]}

    # Cas général avec normal_min / normal_max
    if "normal_min" in norme and "normal_max" in norme:
        if norme["normal_min"] <= valeur <= norme["normal_max"]:
            return {
                "statut": "normal",
                "severite": "none",
                "message": f"Dans les normes ({valeur}{unite}, norme {norme['normal_min']}–{norme['normal_max']}{unite})",
                "source": norme["source"]
            }
        ecart = min(abs(valeur - norme["normal_min"]), abs(valeur - norme["normal_max"]))
        if ecart <= 3:
            return {
                "statut": "limite",
                "severite": "mild",
                "message": f"Légèrement hors norme ({valeur}{unite}, norme {norme['normal_min']}–{norme['normal_max']}{unite})",
                "source": norme["source"]
            }
        elif ecart <= 6:
            return {
                "statut": "pathologique",
                "severite": "moderate",
                "message": f"Déviation modérée ({valeur}{unite}, norme {norme['normal_min']}–{norme['normal_max']}{unite})",
                "source": norme["source"]
            }
        else:
            return {
                "statut": "pathologique",
                "severite": "significant",
                "message": f"Déviation significative ({valeur}{unite}, norme {norme['normal_min']}–{norme['normal_max']}{unite})",
                "source": norme["source"]
            }

    return {"statut": "non_evalue", "message": "Impossible d'évaluer cette mesure"}
