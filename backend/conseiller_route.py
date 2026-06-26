"""
BioLens AI — Route Conseiller IA
A ajouter dans ton fichier main.py FastAPI

Installation : pip install anthropic
Configuration : ajouter ANTHROPIC_API_KEY dans .env
"""

from fastapi import APIRouter, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os
import httpx

router = APIRouter()

class ConseillerRequest(BaseModel):
    prompt: str
    gabarit: str = ""
    pointure: int = 43
    longueur: int = 265
    largeur: int = 90
    epaisseur: float = 3.0
    infill: int = 20
    murs: int = 3
    couches_dessus: int = 5
    vitesse: float = 25
    elements: list[str] = []
    zones_actives: str = ""
    hauteur_max: int = 0
    poids: int = 70
    activite: str = "ville"
    type_chaussure: str = "ville"
    port_heures: int = 8
    diabetique: bool = False
    pied_creux: bool = False
    metatarsalgie: bool = False
    question: str = ""


@router.post("/api/conseiller")
async def conseiller_ia(req: ConseillerRequest):
    """
    Proxy vers l'API Anthropic pour le Conseiller IA BioLens.
    Necessite ANTHROPIC_API_KEY dans les variables d'environnement.
    """
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="ANTHROPIC_API_KEY manquante. Ajoutez-la dans votre fichier .env"
        )

    # Construction du prompt complet
    system_prompt = """Tu es un expert en podologie clinique et impression 3D médicale spécialisé en orthèses plantaires.
Tu conseilles un podologue qui utilise BioLens AI avec une Artillery Sidewinder X1 et du filament TPU 95A 1.75mm.
Réponds en français, de façon directe et professionnelle.
Structure : 1) Verdict clair, 2) Points critiques si besoin, 3) Recommandations avec chiffres précis.
Max 280 mots. Texte brut sans markdown."""

    user_message = f"""SEMELLE ANALYSÉE :
- Gabarit : {req.gabarit}
- Pointure : {req.pointure} ({req.longueur}×{req.largeur}mm)
- Épaisseur base : {req.epaisseur}mm
- Éléments actifs : {', '.join(req.elements) if req.elements else 'aucun'}
- Zones actives : {req.zones_actives or 'aucune'}
- Hauteur max zone : {req.hauteur_max}mm

PROFIL PATIENT :
- Poids : {req.poids}kg
- Activité : {req.activite}
- Chaussure : {req.type_chaussure}
- Port quotidien : {req.port_heures}h/jour
- Diabétique : {'oui' if req.diabetique else 'non'}
- Pied creux : {'oui' if req.pied_creux else 'non'}
- Métatarsalgie : {'oui' if req.metatarsalgie else 'non'}

PARAMÈTRES IMPRESSION :
- Infill : {req.infill}% gyroïde
- Murs : {req.murs}
- Couches dessus : {req.couches_dessus}
- Vitesse : {req.vitesse}mm/s
- Buse : 228°C / Plateau : 40°C

QUESTION : {req.question or f'Analyse complète de cette semelle pour ce patient de {req.poids}kg, activité {req.activite}'}"""

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": api_key,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": "claude-sonnet-4-20250514",
                    "max_tokens": 1024,
                    "system": system_prompt,
                    "messages": [
                        {"role": "user", "content": user_message}
                    ]
                }
            )

        if response.status_code != 200:
            raise HTTPException(
                status_code=response.status_code,
                detail=f"Erreur API Anthropic : {response.text}"
            )

        data = response.json()
        text = data["content"][0]["text"]
        return {"conseil": text}

    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Timeout API Anthropic")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
