import os
import httpx

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:4000")


async def get(token: str, path: str, params: dict | None = None) -> any:
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{BACKEND_URL}{path}",
            headers={"Authorization": f"Bearer {token}"},
            params=params or {},
            timeout=10.0,
        )
        response.raise_for_status()
        return response.json()
