"""Protection de l'API par token applicatif local.

BioLens est une application mono-praticien : on protège l'API avec un secret
partagé (``APP_TOKEN``) que le frontend envoie dans l'en-tête ``X-App-Token``
sur chaque requête vers le backend. L'objectif est d'empêcher tout accès non
autorisé au backend (notamment via le réseau local quand le scan mobile est
actif), pas de gérer des identités multiples.

On utilise un en-tête dédié (et non ``Authorization``) pour ne pas entrer en
conflit avec les jetons déjà transportés par certaines routes (PSC, etc.).

Si ``APP_TOKEN`` n'est pas défini (suite de tests, lancement sans configuration),
la protection est inactive : on n'empêche jamais le service de démarrer. Elle
devient active dès que la variable est renseignée dans ``backend/.env``.
"""

import os
import secrets

from starlette.requests import Request
from starlette.responses import JSONResponse

# Chemins joignables sans token applicatif :
#  - racine / santé / normes / IP locale (informations publiques, sans données)
#  - sessions de scan mobile : le téléphone s'authentifie via un token éphémère
#    de session dédié, pas via le token applicatif
#  - flux OAuth ProSantéConnect : redirections externes qui ne peuvent pas
#    porter d'en-tête personnalisé
#  - documentation OpenAPI
_PUBLIC_EXACT = {
    "/",
    "/normes",
    "/local-ip",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/favicon.ico",
    "/api/billing/webhook",  # appelé par Stripe (sans token applicatif)
}
_PUBLIC_PREFIXES = ("/scan-sessions", "/auth")


def _is_public(path: str) -> bool:
    if path in _PUBLIC_EXACT:
        return True
    return any(path == p or path.startswith(p + "/") for p in _PUBLIC_PREFIXES)


async def app_token_guard(request: Request, call_next):
    """Middleware : exige ``X-App-Token`` sur les routes protégées."""
    # Les préflights CORS (OPTIONS) ne portent pas d'en-tête personnalisé.
    if request.method == "OPTIONS" or _is_public(request.url.path):
        return await call_next(request)

    expected = os.getenv("APP_TOKEN") or ""
    if not expected:
        # Protection non configurée : on laisse passer (dev / tests).
        return await call_next(request)

    provided = request.headers.get("X-App-Token", "")
    if not secrets.compare_digest(provided, expected):
        return JSONResponse(
            status_code=401,
            content={"detail": "Token applicatif invalide ou absent."},
        )
    return await call_next(request)
