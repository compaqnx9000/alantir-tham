import { pool } from '../../db';

export interface CreateEventInput {
  event_type: string;
  severity: number;
  timestamp?: string;
  lon?: number;
  lat?: number;
  track_id?: string;
  sensor_id?: string;
  area_id?: string;
  platform_id?: string;
  description?: string;
  payload?: Record<string, any>;
}

export async function createEvent(input: CreateEventInput) {
  const res = await pool.query(
    `INSERT INTO events
     (event_type, severity, timestamp, geom,
      track_id, sensor_id, area_id, platform_id,
      description, payload)
     VALUES
     ($1, $2, COALESCE($3, NOW()),
      CASE WHEN $4 IS NOT NULL AND $5 IS NOT NULL
           THEN ST_SetSRID(ST_MakePoint($4, $5), 4326) END,
      $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      input.event_type,
      input.severity,
      input.timestamp || null,
      input.lon ?? null,
      input.lat ?? null,
      input.track_id || null,
      input.sensor_id || null,
      input.area_id || null,
      input.platform_id || null,
      input.description || '',
      input.payload || {},
    ]
  );
  return res.rows[0];
}

export async function listEvents(limit = 50) {
  const res = await pool.query(
    `SELECT e.*,
            a.name AS area_name,
            p.name AS platform_name,
            s.name AS sensor_name
     FROM events e
     LEFT JOIN areas a ON a.id = e.area_id
     LEFT JOIN platforms p ON p.id = e.platform_id
     LEFT JOIN sensors s ON s.id = e.sensor_id
     ORDER BY e.created_at DESC
     LIMIT $1`,
    [limit]
  );
  return res.rows;
}
