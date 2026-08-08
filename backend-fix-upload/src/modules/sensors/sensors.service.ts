import { pool } from '../../db';

export interface Sensor {
  id: string;
  name: string;
  type: string;
  status: string;
  lon: number | null;
  lat: number | null;
  config: Record<string, any>;
  metadata: Record<string, any>;
}

export async function listSensors(): Promise<Sensor[]> {
  const res = await pool.query(
    `SELECT id, name, type, status,
            ST_X(location) AS lon,
            ST_Y(location) AS lat,
            config, metadata
     FROM sensors
     ORDER BY created_at DESC`
  );
  return res.rows;
}
