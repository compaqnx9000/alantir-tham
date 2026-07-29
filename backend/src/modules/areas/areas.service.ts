import { pool } from '../../db';

export interface Area {
  id: string;
  name: string;
  type: string;
  geojson: any;
  attributes: Record<string, any>;
}

export async function listAreas(): Promise<Area[]> {
  const res = await pool.query(
    `SELECT id, name, type,
            ST_AsGeoJSON(geom) AS geojson,
            attributes
     FROM areas
     ORDER BY created_at DESC`
  );
  return res.rows.map((row) => ({
    ...row,
    geojson: JSON.parse(row.geojson),
  }));
}
