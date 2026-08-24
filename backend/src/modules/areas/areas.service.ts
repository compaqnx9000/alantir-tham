import { pool } from '../../db';

export interface Area {
  id: string;
  name: string;
  type: string;
  geojson: any;
  attributes: Record<string, any>;
}

export interface CreateAreaInput {
  name: string;
  type: string;
  coordinates: number[][]; // [lon, lat]
  attributes?: Record<string, any>;
}

export async function listAreas(): Promise<Area[]> {
  const res = await pool.query(
    `SELECT id, name, type,
            ST_AsGeoJSON(geom) AS geojson,
            attributes
     FROM areas
     ORDER BY created_at DESC`
  );
  return res.rows.map((row: any) => ({
    ...row,
    geojson: JSON.parse(row.geojson),
  }));
}

export async function getAreaById(id: string): Promise<Area | null> {
  const res = await pool.query(
    `SELECT id, name, type, ST_AsGeoJSON(geom) AS geojson, attributes
     FROM areas
     WHERE id = $1`,
    [id]
  );
  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  return { ...row, geojson: JSON.parse(row.geojson) };
}

function buildWkt(coordinates: number[][]): string {
  const ring = [...coordinates];
  if (ring.length > 0) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push(first);
    }
  }
  return `POLYGON((${ring.map((c) => `${c[0]} ${c[1]}`).join(',')}))`;
}

export async function createArea(input: CreateAreaInput): Promise<Area> {
  const wkt = buildWkt(input.coordinates);
  const res = await pool.query(
    `INSERT INTO areas (name, type, geom, attributes)
     VALUES ($1, $2, ST_GeomFromText($3, 4326), $4)
     RETURNING id, name, type, ST_AsGeoJSON(geom) AS geojson, attributes`,
    [input.name, input.type, wkt, input.attributes || {}]
  );
  const row = res.rows[0];
  const area = { ...row, geojson: JSON.parse(row.geojson) };
  try {
    const { ensureAreaObject } = await import('../ontology/ontology.service');
    await ensureAreaObject({ id: area.id, name: area.name, type: area.type });
    await pool.query(
      `UPDATE objects o
       SET geom = a.geom, updated_at = NOW()
       FROM object_aliases al
       JOIN areas a ON a.id = al.value::uuid
       WHERE al.scheme = 'area' AND al.value = $1 AND o.id = al.object_id`,
      [area.id]
    );
  } catch (err: any) {
    console.warn('[areas] ensureAreaObject failed', err?.message || err);
  }
  return area;
}

export async function updateArea(id: string, input: Partial<CreateAreaInput>): Promise<Area | null> {
  const updates: string[] = [];
  const params: any[] = [];
  let idx = 1;

  if (input.name) {
    updates.push(`name = $${idx++}`);
    params.push(input.name);
  }
  if (input.type) {
    updates.push(`type = $${idx++}`);
    params.push(input.type);
  }
  if (input.attributes) {
    updates.push(`attributes = $${idx++}`);
    params.push(JSON.stringify(input.attributes));
  }
  if (input.coordinates && input.coordinates.length > 0) {
    const wkt = buildWkt(input.coordinates);
    updates.push(`geom = ST_GeomFromText($${idx++}, 4326)`);
    params.push(wkt);
  }

  if (updates.length === 0) {
    return getAreaById(id);
  }

  params.push(id);
  const res = await pool.query(
    `UPDATE areas
     SET ${updates.join(', ')}, updated_at = NOW()
     WHERE id = $${idx}
     RETURNING id, name, type, ST_AsGeoJSON(geom) AS geojson, attributes`,
    params
  );

  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  return { ...row, geojson: JSON.parse(row.geojson) };
}

export async function deleteArea(id: string): Promise<void> {
  await pool.query('DELETE FROM areas WHERE id = $1', [id]);
}

export async function findPointInAreas(lon: number, lat: number): Promise<Area[]> {
  const res = await pool.query(
    `SELECT id, name, type, ST_AsGeoJSON(geom) AS geojson, attributes
     FROM areas
     WHERE ST_Intersects(geom, ST_SetSRID(ST_MakePoint($1, $2), 4326))`,
    [lon, lat]
  );
  return res.rows.map((row: any) => ({ ...row, geojson: JSON.parse(row.geojson) }));
}

export async function findTargetsInArea(areaId: string) {
  const res = await pool.query(
    `SELECT t.*
     FROM v_track_summary t
     CROSS JOIN areas a
     WHERE a.id = $1
       AND t.latest_lon IS NOT NULL
       AND t.latest_lat IS NOT NULL
       AND ST_Intersects(
         a.geom,
         ST_SetSRID(ST_MakePoint(t.latest_lon, t.latest_lat), 4326)
       )`,
    [areaId]
  );
  return res.rows;
}

export async function findNearbyTargets(lon: number, lat: number, radiusMeters: number) {
  const res = await pool.query(
    `SELECT t.*
     FROM v_track_summary t
     WHERE t.latest_lon IS NOT NULL
       AND t.latest_lat IS NOT NULL
       AND ST_DWithin(
         ST_SetSRID(ST_MakePoint(t.latest_lon, t.latest_lat), 4326)::geography,
         ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
         $3
       )
     ORDER BY ST_Distance(
       ST_SetSRID(ST_MakePoint(t.latest_lon, t.latest_lat), 4326)::geography,
       ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
     )`,
    [lon, lat, radiusMeters]
  );
  return res.rows;
}
