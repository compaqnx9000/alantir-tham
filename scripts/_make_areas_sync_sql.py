"""Turn local areas JSON export into idempotent SQL for cloud sa DB."""
from __future__ import annotations

import json
from pathlib import Path

SRC = Path(r"D:\WORK\ZeroGLab\Devin-Projects\situation-awareness\.local-run\areas-export.json")
DEST = Path(r"D:\WORK\ZeroGLab\Devin-Projects\situation-awareness\.local-run\areas-sync.sql")


def esc(s: str) -> str:
    return s.replace("'", "''")


def main() -> None:
    areas = json.loads(SRC.read_text(encoding="utf-8"))
    lines = ["-- Sync local areas to cloud (upsert by id)", "BEGIN;"]
    for a in areas:
        geo = json.dumps(a["geojson"], ensure_ascii=False)
        attrs = json.dumps(a.get("attributes") or {}, ensure_ascii=False)
        lines.append(
            "INSERT INTO areas (id, name, type, geom, attributes) VALUES ("
            f"'{a['id']}', '{esc(a['name'])}', '{esc(a['type'])}', "
            f"ST_SetSRID(ST_GeomFromGeoJSON('{esc(geo)}'), 4326), "
            f"'{esc(attrs)}'::jsonb"
            ") ON CONFLICT (id) DO UPDATE SET "
            "name=EXCLUDED.name, type=EXCLUDED.type, geom=EXCLUDED.geom, "
            "attributes=EXCLUDED.attributes, updated_at=NOW();"
        )
    lines.append(
        """
INSERT INTO objects (type, name, status, props)
SELECT 'area', a.name, 'active',
       jsonb_build_object('kind','ops_area','areaId', a.id::text, 'areaType', a.type, 'source','areas')
FROM areas a
WHERE NOT EXISTS (
  SELECT 1 FROM object_aliases al WHERE al.scheme='area' AND al.value = a.id::text
);
INSERT INTO object_aliases (object_id, scheme, value)
SELECT o.id, 'area', a.id::text
FROM areas a
JOIN objects o ON o.type='area' AND o.name=a.name
WHERE NOT EXISTS (
  SELECT 1 FROM object_aliases al WHERE al.scheme='area' AND al.value=a.id::text
)
ON CONFLICT (scheme, value) DO NOTHING;
"""
    )
    lines.append("COMMIT;")
    lines.append("SELECT name, type FROM areas ORDER BY created_at;")
    DEST.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {DEST} areas={len(areas)} bytes={DEST.stat().st_size}")


if __name__ == "__main__":
    main()
