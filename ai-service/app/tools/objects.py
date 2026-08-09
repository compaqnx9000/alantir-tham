from typing import Any

from .backend_client import get


async def get_object_detail(token: str, object_id: str):
    """Fetch ontology object + recent observations + links for AI context."""
    return await get(token, f"/api/objects/{object_id}")


def _data_block(payload: Any) -> dict:
    if not payload or not isinstance(payload, dict):
        return {}
    data = payload.get("data")
    return data if isinstance(data, dict) else {}


def extract_citations(payload: Any, limit_obs: int = 6, limit_links: int = 6) -> list[dict]:
    """Deterministic evidence chips for COP / ObjectPanel (not LLM-invented)."""
    data = _data_block(payload)
    obs = data.get("observations") or []
    links = data.get("links") or []
    obj = data.get("object") or {}
    self_id = str(obj.get("id") or "")
    out: list[dict] = []

    for row in obs[:limit_obs]:
        if not isinstance(row, dict):
            continue
        oid = row.get("id")
        if not oid:
            continue
        payload_row = row.get("payload") if isinstance(row.get("payload"), dict) else {}
        conf = payload_row.get("confidence") or payload_row.get("conf")
        out.append(
            {
                "kind": "observation",
                "id": str(oid),
                "source": row.get("source") or "",
                "observedAt": row.get("observedAt") or row.get("observed_at"),
                "ingestedAt": row.get("ingestedAt") or row.get("ingested_at"),
                "externalId": row.get("externalId") or row.get("external_id"),
                "confidence": conf,
                "label": row.get("source") or "observation",
            }
        )

    for link in links[:limit_links]:
        if not isinstance(link, dict):
            continue
        lid = link.get("id")
        if not lid:
            continue
        rel = link.get("relType") or link.get("rel_type") or "?"
        src_id = str(link.get("srcId") or link.get("src_id") or "")
        outbound = src_id == self_id
        other = (
            (link.get("dstName") or link.get("dst_id"))
            if outbound
            else (link.get("srcName") or link.get("src_id"))
        )
        conf = link.get("confidence")
        out.append(
            {
                "kind": "link",
                "id": str(lid),
                "relType": rel,
                "confidence": conf,
                "otherName": other or "",
                "label": f"{rel} → {other or '—'}",
            }
        )

    return out


def summarize_object(payload: Any) -> str:
    """Compact text context for the LLM (avoid dumping huge JSON)."""
    if not payload:
        return "对象上下文为空。"
    data = _data_block(payload)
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
            lid = link.get("id") or ""
            conf = link.get("confidence")
            conf_s = f" conf={conf}" if conf is not None else ""
            link_bits.append(f"[link:{lid}] {rel}:{src}->{dst}{conf_s}")
        if link_bits:
            lines.append("关联: " + "; ".join(link_bits))

    if obs:
        lines.append(f"近期观测条数: {len(obs)}")
        for latest in obs[:5]:
            if not isinstance(latest, dict):
                continue
            oid = latest.get("id") or ""
            src = latest.get("source") or "—"
            when = latest.get("observedAt") or latest.get("observed_at") or "—"
            ingested = latest.get("ingestedAt") or latest.get("ingested_at") or ""
            ing_s = f" ingested={ingested}" if ingested else ""
            lines.append(
                f"[obs:{oid}] source={src} at={when}{ing_s} "
                f"@ ({latest.get('lat')}, {latest.get('lng')})"
            )

    return "\n".join(lines)
