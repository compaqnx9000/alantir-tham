import * as satellite from 'satellite.js';
import { pool } from '../../db';
import { broadcast } from '../websocket/websocket.service';

export interface Satellite {
  id: string;
  name: string;
  norad_id: string;
  tle_line1: string;
  tle_line2: string;
  attributes: Record<string, any>;
}

export interface SatellitePosition {
  timestamp: string;
  lon: number;
  lat: number;
  altitude: number;
}

let broadcastInterval: NodeJS.Timeout | null = null;

export async function listSatellites(): Promise<Satellite[]> {
  const res = await pool.query(
    `SELECT id, name, norad_id, tle_line1, tle_line2, attributes
     FROM satellites
     ORDER BY created_at DESC`
  );
  return res.rows;
}

export async function getSatellite(id: string): Promise<Satellite | null> {
  const res = await pool.query(
    `SELECT id, name, norad_id, tle_line1, tle_line2, attributes
     FROM satellites
     WHERE id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

export function computePosition(tle1: string, tle2: string, date = new Date()): SatellitePosition | null {
  const satrec = (satellite as any).twoline2satrec(tle1, tle2);
  const posVel = (satellite as any).propagate(satrec, date);
  const positionEci = posVel?.position;
  if (!positionEci || typeof positionEci === 'boolean') return null;

  const gmst = (satellite as any).gstime(date);
  const gd = (satellite as any).eciToGeodetic(positionEci, gmst);
  return {
    timestamp: date.toISOString(),
    lon: (satellite as any).degreesLong(gd.longitude),
    lat: (satellite as any).degreesLat(gd.latitude),
    altitude: gd.height,
  };
}

export async function computeAndStoreOrbit(
  satelliteId: string,
  minutes = 90,
  step = 1
): Promise<SatellitePosition[]> {
  const sat = await getSatellite(satelliteId);
  if (!sat) throw new Error('Satellite not found');
  if (!sat.tle_line1 || !sat.tle_line2) throw new Error('TLE not available');

  const now = new Date();
  const points: SatellitePosition[] = [];
  for (let m = 0; m <= minutes; m += step) {
    const t = new Date(now.getTime() + m * 60 * 1000);
    const pos = computePosition(sat.tle_line1, sat.tle_line2, t);
    if (pos) points.push(pos);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM satellite_orbits WHERE satellite_id = $1', [satelliteId]);
    for (const p of points) {
      await client.query(
        `INSERT INTO satellite_orbits (satellite_id, timestamp, geom, altitude)
         VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326), $5)`,
        [satelliteId, p.timestamp, p.lon, p.lat, p.altitude]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return points;
}

export async function getOrbitPoints(satelliteId: string): Promise<SatellitePosition[]> {
  const res = await pool.query(
    `SELECT satellite_id, timestamp,
            ST_X(geom) AS lon, ST_Y(geom) AS lat,
            altitude
     FROM satellite_orbits
     WHERE satellite_id = $1
     ORDER BY timestamp ASC`,
    [satelliteId]
  );
  return res.rows;
}

export async function getCurrentPosition(satelliteId: string): Promise<SatellitePosition | null> {
  const sat = await getSatellite(satelliteId);
  if (!sat || !sat.tle_line1 || !sat.tle_line2) return null;
  return computePosition(sat.tle_line1, sat.tle_line2);
}

export function startSatelliteBroadcast(intervalMs = 5000) {
  if (broadcastInterval) return;
  broadcastInterval = setInterval(async () => {
    try {
      const satellites = await listSatellites();
      for (const sat of satellites) {
        const pos = await getCurrentPosition(sat.id);
        if (pos) {
          broadcast('satellite:position', { ...sat, position: pos });
        }
      }
    } catch {
      // ignore broadcast errors
    }
  }, intervalMs);
}
