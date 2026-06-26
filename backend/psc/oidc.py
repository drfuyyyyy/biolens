from urllib.parse import urlencode
import secrets

import httpx

from .config import get_config, get_endpoints


def generate_state_nonce():
    return secrets.token_urlsafe(32), secrets.token_urlsafe(32)


def build_authorize_url(state: str, nonce: str) -> str:
    config = get_config()
    endpoints = get_endpoints()
    params = {
        "response_type": "code",
        "client_id": config.client_id,
        "redirect_uri": config.redirect_uri,
        "scope": "openid scope_all",
        "acr_values": "eidas1",
        "state": state,
        "nonce": nonce,
    }
    return f"{endpoints['authorize']}?{urlencode(params)}"


async def exchange_code_for_userinfo(code: str) -> dict:
    config = get_config()
    endpoints = get_endpoints()

    async with httpx.AsyncClient() as client:
        token_resp = await client.post(
            endpoints["token"],
            data={
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": config.redirect_uri,
                "client_id": config.client_id,
                "client_secret": config.client_secret,
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            timeout=10.0,
        )
        token_resp.raise_for_status()
        access_token = token_resp.json()["access_token"]

        userinfo_resp = await client.get(
            endpoints["userinfo"],
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=10.0,
        )
        userinfo_resp.raise_for_status()
        return userinfo_resp.json()
