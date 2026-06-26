import os
from dataclasses import dataclass


@dataclass
class PSCConfig:
    mode: str
    client_id: str
    client_secret: str
    redirect_uri: str


BAS_ENDPOINTS = {
    "authorize": "https://wallet.bas.psc.esante.gouv.fr/auth",
    "token": "https://auth.bas.psc.esante.gouv.fr/auth/realms/esante-wallet/protocol/openid-connect/token",
    "userinfo": "https://auth.bas.psc.esante.gouv.fr/auth/realms/esante-wallet/protocol/openid-connect/userinfo",
    "logout": "https://auth.bas.psc.esante.gouv.fr/auth/realms/esante-wallet/protocol/openid-connect/logout",
}

PROD_ENDPOINTS = {
    "authorize": "https://wallet.esw.esante.gouv.fr/auth",
    "token": "https://auth.esante.gouv.fr/auth/realms/esante-wallet/protocol/openid-connect/token",
    "userinfo": "https://auth.esante.gouv.fr/auth/realms/esante-wallet/protocol/openid-connect/userinfo",
    "logout": "https://auth.esante.gouv.fr/auth/realms/esante-wallet/protocol/openid-connect/logout",
}


def get_config() -> PSCConfig:
    return PSCConfig(
        mode=os.getenv("PSC_MODE", "mock").lower(),
        client_id=os.getenv("PSC_CLIENT_ID", "mock"),
        client_secret=os.getenv("PSC_CLIENT_SECRET", "mock"),
        redirect_uri=os.getenv("PSC_REDIRECT_URI", "http://localhost:8000/auth/callback"),
    )


def get_endpoints() -> dict:
    mode = os.getenv("PSC_MODE", "mock").lower()
    if mode == "prod":
        return PROD_ENDPOINTS
    return BAS_ENDPOINTS
