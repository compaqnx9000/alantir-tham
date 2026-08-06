from typing import Any

from .backend_client import get


async def get_object_detail(token: str, object_id: str):
    """Fetch ontology object + recent observations + links for AI context."""
    return await get(token, f"/api/objects/{object_id}")


def summarize_object(payload: Any) -> str:
    """Compact text context for the LLM (avoid dumping huge JSON)."""
    if not payload:
        return "对象上下文为空。"
    data = payload.get("data") if isinstance(payload, dict) else None
    if not data:
        return str(payload)[:2000]

    obj = data.get("object") or {}
    obs = data.get("observations") or []
    links = data.get("links") or []

    lines = [
        f"对象ID: {obj.get('id')}",
        f"名称: {obj.get('name') or '—'}",
        f"类型: {obj.get('type') or '—'}",
        f"状态: {obj.get('status') or '—'}",
    ]
    lat, lng = obj.get("lat"), obj.get("lng")
    if lat is not None and lng is not None:
        lines.append(f"坐标: {lat}, {lng}")
    props = obj.get("props") or {}
    if isinstance(props, dict) and props:
        # Keep a handful of useful props
        keys = list(props.keys())[:12]
        prop_bits = [f"{k}={props[k]}" for k in keys]
        lines.append("属性: " + "; ".join(prop_bits))

    aliases = obj.get("aliases") or []
    if aliases:
        alias_bits = [
            f"{a.get('scheme')}={a.get('value')}"
            for a in aliases[:8]
            if isinstance(a, dict)
        ]
        if alias_bits:
            lines.append("别名: " + ", ".join(alias_bits))

    if links:
        link_bits = []
        for link in links[:12]:
            if not isinstance(link, dict):
                continue
            rel = link.get("relType") or link.get("rel_type") or "?"
            src = link.get("srcName") or link.get("src_id") or ""
            dst = link.get("dstName") or link.get("dst_id") or ""
            link_bits.append(f"{rel}:{src}->{dst}")
        if link_bits:
            lines.append("关联: " + "; ".join(link_bits))

    if obs:
        lines.append(f"近期观测条数: {len(obs)}")
        latest = obs[0] if isinstance(obs[0], dict) else None
        if latest:
            lines.append(
                f"最近观测: {latest.get('observedAt') or latest.get('observed_at') or '—'} "
                f"@ ({latest.get('lat')}, {latest.get('lng')})"
            )

    return "\n".join(lines)
