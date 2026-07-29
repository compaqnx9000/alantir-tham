from .backend_client import get


async def get_active_targets(token: str):
    return await get(token, "/api/tracks")


async def get_target_points(token: str, track_id: str):
    return await get(token, f"/api/tracks/{track_id}/points")
