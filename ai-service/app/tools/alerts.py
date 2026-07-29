from .backend_client import get


async def get_recent_alerts(token: str, status: str = "new"):
    return await get(token, "/api/alerts", {"status": status})
