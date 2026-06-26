import os
import uuid
from typing import Optional

import httpx


async def transmettre_fse(fse_data: dict, client_id: Optional[str], client_secret: Optional[str]) -> dict:
    if os.getenv("SANTEOS_SANDBOX", "true").lower() == "true":
        return {"id": f"sandbox-{uuid.uuid4()}", "status": "accepted"}

    base_url = os.getenv("SANTEOS_BASE_URL")
    if not base_url:
        raise RuntimeError("SANTEOS_BASE_URL manquant")
    if not client_id or not client_secret:
        raise RuntimeError("Identifiants SANTEOS manquants")

    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            f"{base_url.rstrip('/')}/fse",
            json=fse_data,
            auth=(client_id, client_secret),
        )
        response.raise_for_status()
        return response.json()
