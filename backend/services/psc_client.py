import os
import secrets
from datetime import datetime, timedelta
from typing import Optional
from urllib.parse import urlencode

import httpx


PSC_STATE_COOKIE = "biolens_psc_state"


class PSCConfigurationError(RuntimeError):
    pass


def psc_base_url() -> str:
    return os.getenv("PSC_BASE_URL", "https://auth.bas.esw.esante.gouv.fr/auth/realms/esante-wallet").rstrip("/")


def psc_redirect_uri() -> str:
    return os.getenv("PSC_REDIRECT_URI", "http://127.0.0.1:8000/api/v1/auth/psc/callback")


def psc_client_id() -> Optional[str]:
    value = os.getenv("PSC_CLIENT_ID")
    return value if value and value != "xxx" else None


def psc_client_secret() -> Optional[str]:
    value = os.getenv("PSC_CLIENT_SECRET")
    return value if value and value != "xxx" else None


def ensure_psc_configured() -> tuple[str, str]:
    client_id = psc_client_id()
    client_secret = psc_client_secret()
    if not client_id or not client_secret:
        raise PSCConfigurationError("PSC_CLIENT_ID et PSC_CLIENT_SECRET doivent etre configures")
    return client_id, client_secret


def build_authorization_url() -> tuple[str, str]:
    client_id, _ = ensure_psc_configured()
    state = secrets.token_urlsafe(32)
    params = {
        "response_type": "code",
        "client_id": client_id,
        "redirect_uri": psc_redirect_uri(),
        "scope": "openid profile",
        "state": state,
    }
    return f"{psc_base_url()}/protocol/openid-connect/auth?{urlencode(params)}", state


def exchange_code_for_tokens(code: str) -> dict:
    client_id, client_secret = ensure_psc_configured()
    response = httpx.post(
        f"{psc_base_url()}/protocol/openid-connect/token",
        data={
            "grant_type": "authorization_code",
            "redirect_uri": psc_redirect_uri(),
            "client_id": client_id,
            "client_secret": client_secret,
            "code": code,
        },
        timeout=20,
    )
    response.raise_for_status()
    return response.json()


def refresh_tokens(refresh_token: str) -> dict:
    client_id, client_secret = ensure_psc_configured()
    response = httpx.post(
        f"{psc_base_url()}/protocol/openid-connect/token",
        data={
            "grant_type": "refresh_token",
            "redirect_uri": psc_redirect_uri(),
            "client_id": client_id,
            "client_secret": client_secret,
            "refresh_token": refresh_token,
        },
        timeout=20,
    )
    response.raise_for_status()
    return response.json()


def token_expiry_from_response(tokens: dict) -> datetime:
    expires_in = int(tokens.get("expires_in") or 0)
    return datetime.utcnow() + timedelta(seconds=max(0, expires_in - 30))
