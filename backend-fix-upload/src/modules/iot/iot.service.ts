import { pool } from '../../db';

export interface IotData {
  id: string;
  sensor_id: string;
  sensor_name?: string;
  timestamp: string;
  lon: number | null;
  lat: number | null;
  value_json: Record<string, any>;
  received_at: string;
}

export async function insertIotData(input: {
  sensor_id: string;
  timestamp?: string;
  lon?: number;
  lat?: number;
  value_json: Record<string, any>;
}): Promise<IotData> {
  const res = await pool.query(
    `INSERT INTO iot_data (sensor_id, timestamp, geom, value_json)
     VALUES ($1, COALESCE($2, NOW()), ST_SetSRID(ST_MakePoint($3, $4), 4326), $5)
     RETURNING id, sensor_id, timestamp,
               ST_X(geom) AS lon,
               ST_Y(geom) AS lat,
               value_json, received_at`,
    [input.sensor_id, input.timestamp || null, input.lon ?? null, input.lat ?? null, input.value_json]
  );
  return res.rows[0];
}

export async function listLatestIot(sensorId?: string, limit = 20): Promise<IotData[]> {
  const params: any[] = [limit];
  let where = '';
  if (sensorId) {
    where = 'WHERE d.sensor_id = $2';
    params.push(sensorId);
  }
  const res = await pool.query(
    `SELECT d.id, d.sensor_id, s.name AS sensor_name, d.timestamp,
            ST_X(d.geom) AS lon, ST_Y(d.geom) AS lat,
            d.value_json, d.received_at
     FROM iot_data d
     JOIN sensors s ON s.id = d.sensor_id
     ${where}
     ORDER BY d.timestamp DESC
     LIMIT $1`,
    params
  );
  return res.rows;
}
