from .backend_client import get


async def get_latest_iot(token: str, limit: int = 10):
    return await get(token, "/api/iot/latest", {"limit": limit})
