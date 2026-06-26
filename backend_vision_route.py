# ════════════════════════════════════════════════════════════════
# ROUTE CLAUDE VISION — À AJOUTER DANS main.py
#
# Copiez-collez ce code à la FIN de votre main.py (avant if __name__)
# Puis redémarrez le backend : python main.py
# ════════════════════════════════════════════════════════════════

from fastapi import HTTPException
from pydantic import BaseModel
from typing import Any, List, Dict
import httpx
import os

# ── Modèle de requête ─────────────────────────────────────────
class VisionRequest(BaseModel):
    model: str
    max_tokens: int
    messages: List[Dict[str, Any]]


# ── Route proxy pour éviter les problèmes CORS ────────────────
@app.post("/api/claude-vision")
async def claude_vision(req: VisionRequest):
    """
    Proxy vers l'API Anthropic.
    Le frontend envoie son image ici, on transfère à Anthropic,
    et on renvoie la réponse au frontend.
    """
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="ANTHROPIC_API_KEY non définie. Créez un fichier .env avec ANTHROPIC_API_KEY=sk-ant-..."
        )

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": api_key,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": req.model,
                    "max_tokens": req.max_tokens,
                    "messages": req.messages,
                }
            )

            if resp.status_code != 200:
                raise HTTPException(
                    status_code=resp.status_code,
                    detail=f"Erreur Anthropic: {resp.text[:200]}"
                )

            return resp.json()

    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Timeout - L'IA met trop de temps")
    except httpx.RequestError as e:
        raise HTTPException(status_code=502, detail=f"Erreur réseau: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur: {str(e)}")


# ════════════════════════════════════════════════════════════════
# VÉRIFICATION QUE CORS EST BIEN CONFIGURÉ
#
# Au début de votre main.py, vous DEVEZ avoir quelque chose comme :
#
# from fastapi.middleware.cors import CORSMiddleware
# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["http://localhost:8080", "http://localhost:5173"],
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"],
# )
#
# Sans ça, le navigateur bloque les appels depuis le frontend.
# ════════════════════════════════════════════════════════════════
