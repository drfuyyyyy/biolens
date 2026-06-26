import base64
import datetime
import hashlib
import hmac
import json
import os

from .rpps import extract_identity


SECRET_KEY = os.getenv("BIOLENS_SESSION_SECRET", "dev-secret-change-me")
ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 8


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))


def _json_default(value):
    if isinstance(value, datetime.datetime):
        return int(value.timestamp())
    raise TypeError(f"Unsupported JSON value: {type(value)!r}")


def _sign(message: str) -> str:
    digest = hmac.new(SECRET_KEY.encode("utf-8"), message.encode("ascii"), hashlib.sha256).digest()
    return _b64url_encode(digest)


def _encode_jwt(payload: dict) -> str:
    header = {"alg": ALGORITHM, "typ": "JWT"}
    encoded_header = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    encoded_payload = _b64url_encode(json.dumps(payload, default=_json_default, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{encoded_header}.{encoded_payload}"
    return f"{signing_input}.{_sign(signing_input)}"


def _decode_jwt(token: str) -> dict:
    try:
        encoded_header, encoded_payload, signature = token.split(".")
    except ValueError:
        raise ValueError("Token malformed")

    signing_input = f"{encoded_header}.{encoded_payload}"
    expected_signature = _sign(signing_input)
    if not hmac.compare_digest(signature, expected_signature):
        raise ValueError("Invalid signature")

    header = json.loads(_b64url_decode(encoded_header))
    if header.get("alg") != ALGORITHM:
        raise ValueError("Invalid algorithm")

    payload = json.loads(_b64url_decode(encoded_payload))
    exp = payload.get("exp")
    if exp is not None and int(exp) < int(datetime.datetime.utcnow().timestamp()):
        raise ValueError("Token expired")
    return payload


def create_local_session(userinfo: dict) -> str:
    identity = extract_identity(userinfo)

    if not identity["is_podologue"]:
        raise ValueError(f"Profession non autorisee : {identity['profession']}")

    now = datetime.datetime.utcnow()
    payload = {
        "sub": identity["rpps"],
        "nom": identity["nom"],
        "prenom": identity["prenom"],
        "rpps": identity["rpps"],
        "code_postal": identity["code_postal"],
        "exp": now + datetime.timedelta(hours=TOKEN_EXPIRE_HOURS),
        "iat": now,
    }
    return _encode_jwt(payload)


def decode_local_session(token: str) -> dict:
    return _decode_jwt(token)
