from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, RedirectResponse

from .config import get_config
from .mock import MOCK_PSC_USERINFO
from .oidc import build_authorize_url, exchange_code_for_userinfo, generate_state_nonce
from .session import create_local_session, decode_local_session


router = APIRouter(prefix="/auth", tags=["PSC Auth"])

_pending_states = {}


@router.get("/login")
async def login():
    config = get_config()

    if config.mode == "mock":
        token = create_local_session(MOCK_PSC_USERINFO)
        return JSONResponse({"token": token, "mode": "mock"})

    state, nonce = generate_state_nonce()
    _pending_states[state] = nonce
    url = build_authorize_url(state, nonce)
    return RedirectResponse(url)


@router.get("/callback")
async def callback(code: str, state: str):
    config = get_config()

    if config.mode == "mock":
        raise HTTPException(400, "Mode mock : utiliser /auth/login directement")

    if state not in _pending_states:
        raise HTTPException(400, "State invalide ou expire")

    del _pending_states[state]

    try:
        userinfo = await exchange_code_for_userinfo(code)
    except Exception as exc:
        raise HTTPException(502, f"Erreur PSC : {str(exc)}")

    try:
        token = create_local_session(userinfo)
    except ValueError as exc:
        raise HTTPException(403, str(exc))

    return JSONResponse({"token": token, "mode": config.mode})


@router.get("/me")
async def me(request: Request):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(401, "Non authentifie")
    token = auth.removeprefix("Bearer ")
    try:
        payload = decode_local_session(token)
        return JSONResponse(payload)
    except Exception:
        raise HTTPException(401, "Token invalide ou expire")


@router.post("/logout")
async def logout():
    return JSONResponse({"status": "ok"})
