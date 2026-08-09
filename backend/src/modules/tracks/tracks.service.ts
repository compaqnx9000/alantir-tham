import { pool } from '../../db';

export interface TrackSummary {
  id: string;
  platform_id: string;
  platform_name: string;
  platform_type: string;
  status: string;
  start_time: string;
  end_time: string;
  confidence: number;
  latest_time: string;
  latest_lon: number;
  latest_lat: number;
  latest_altitude: number;
  latest_speed: number;
  latest_heading: number;
}

export interface TrackPoint {
  id: string;
  track_id: string;
  timestamp: string;
  lon: number;
  lat: number;
  altitude: number;
  speed: number;
  heading: number;
  sensor_id: string;
  confidence: number;
}

export async function processDetection(input: {
  platform_id?: string;
  sensor_id: string;
  timestamp?: string;
  lon: number;
  lat: number;
  altitude?: number;
  speed?: number;
  heading?: number;
  confidence?: number;
}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let platformId = input.platform_id;
    if (!platformId) {
      const pRes = await client.query(
        `INSERT INTO platforms (name, type, attributes)
         VALUES ('Unknown-' || substr(md5(random()::text), 1, 6), 'unknown', '{}')
         RETURNING id`
      );
      platformId = pRes.rows[0].id;
    }

    const trackRes = await client.query(
      `SELECT id FROM tracks
       WHERE platform_id = $1 AND status = 'active'
       ORDER BY created_at DESC
       LIMIT 1`,
      [platformId]
    );

    let trackId: string;
    if (trackRes.rows.length > 0) {
      trackId = trackRes.rows[0].id;
    } else {
      const newTrack = await client.query(
        `INSERT INTO tracks (platform_id, start_time, end_time, status, confidence)
         VALUES ($1, COALESCE($2, NOW()), COALESCE($2, NOW()), 'active', $3)
         RETURNING id`,
        [platformId, input.timestamp || null, input.confidence ?? 0.8]
      );
      trackId = newTrack.rows[0].id;
    }

    const pointRes = await client.query(
      `INSERT INTO track_points
       (track_id, timestamp, geom, altitude, speed, heading, sensor_id, confidence)
       VALUES
       ($1, COALESCE($2, NOW()),
        ST_SetSRID(ST_MakePoint($3, $4), 4326),
        $5, $6, $7, $8, $9)
       RETURNING id, track_id, timestamp,
                 ST_X(geom) AS lon, ST_Y(geom) AS lat,
                 altitude, speed, heading, sensor_id, confidence`,
      [
        trackId,
        input.timestamp || null,
        input.lon,
        input.lat,
        input.altitude ?? null,
        input.speed ?? null,
        input.heading ?? null,
        input.sensor_id,
        input.confidence ?? 0.8,
      ]
    );

    await client.query(
      `UPDATE tracks
       SET end_time = COALESCE($1, NOW()),
           updated_at = NOW()
       WHERE id = $2`,
      [input.timestamp || null, trackId]
    );

    await client.query('COMMIT');
    const track = await getTrackSummaryById(trackId);
    return { track, point: pointRes.rows[0] };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function getTrackSummaryById(trackId: string): Promise<TrackSummary | null> {
  const res = await pool.query(`SELECT * FROM v_track_summary WHERE id = $1`, [trackId]);
  return res.rows[0] || null;
}

export async function listActiveTracks(asOf?: string | Date | null): Promise<TrackSummary[]> {
  if (asOf == null || asOf === '') {
    const res = await pool.query(
      `SELECT * FROM v_track_summary
       WHERE status = 'active'
       ORDER BY latest_time DESC`
    );
    return res.rows;
  }
  const at =
    asOf instanceof Date ? asOf.toISOString() : new Date(String(asOf)).toISOString();
  const res = await pool.query(
    `SELECT * FROM v_track_summary
     WHERE start_time <= $1::timestamptz
       AND (end_time IS NULL OR end_time >= $1::timestamptz OR latest_time <= $1::timestamptz)
     ORDER BY latest_time DESC`,
    [at]
  );
  return res.rows;
}

export async function getTrackPoints(
  trackId: string,
  asOf?: string | Date | null
): Promise<TrackPoint[]> {
  if (asOf == null || asOf === '') {
    const res = await pool.query(
      `SELECT id, track_id, timestamp,
              ST_X(geom) AS lon, ST_Y(geom) AS lat,
              altitude, speed, heading, sensor_id, confidence
       FROM track_points
       WHERE track_id = $1
       ORDER BY timestamp ASC`,
      [trackId]
    );
    return res.rows;
  }
  const at =
    asOf instanceof Date ? asOf.toISOString() : new Date(String(asOf)).toISOString();
  const res = await pool.query(
    `SELECT id, track_id, timestamp,
            ST_X(geom) AS lon, ST_Y(geom) AS lat,
            altitude, speed, heading, sensor_id, confidence
     FROM track_points
     WHERE track_id = $1
       AND timestamp <= $2::timestamptz
     ORDER BY timestamp ASC`,
    [trackId, at]
  );
  return res.rows;
}
