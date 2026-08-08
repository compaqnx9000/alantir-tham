import { pool } from '../../db';
import { processDetection } from '../tracks/tracks.service';
import { evaluateTrackPoint } from '../alerts/alert-engine.service';
import { broadcast } from '../websocket/websocket.service';

let simInterval: NodeJS.Timeout | null = null;

interface SimTarget {
  area_id: string;
  area_name: string;
  lon: number;
  lat: number;
}

interface SimTrack {
  platform_id: string;
  platform_name: string;
  track_id: string;
  lon: number;
  lat: number;
  altitude: number;
}

async function getSensorId(): Promise<string | null> {
  const res = await pool.query(
    `SELECT id FROM sensors
     WHERE type IN ('uav', 'radar', 'manual')
     ORDER BY created_at ASC
     LIMIT 1`
  );
  return res.rows[0]?.id ?? null;
}

/** Prefer Taiwan / no_fly areas that have an enabled *enter* area rule. */
async function pickTarget(): Promise<SimTarget | null> {
  const res = await pool.query(
    `SELECT a.id AS area_id, a.name AS area_name,
            ST_X(ST_Centroid(a.geom)) AS lon,
            ST_Y(ST_Centroid(a.geom)) AS lat,
            a.type
     FROM alert_rules r
     JOIN areas a ON a.id = r.area_id
     WHERE r.rule_type = 'area'
       AND r.enabled = true
       AND a.geom IS NOT NULL
       AND COALESCE(r.conditions->>'mode', r.conditions->>'type', 'enter') IN ('enter', '')
     ORDER BY
       CASE
         WHEN a.name ILIKE '%taiwan%' OR a.name ILIKE '%台湾%' OR a.name ILIKE '%台灣%'
           OR a.name ILIKE '%tw%' THEN 0
         WHEN a.type = 'no_fly' THEN 1
         ELSE 2
       END,
       r.created_at DESC
     LIMIT 1`
  );
  return res.rows[0] ?? null;
}

async function pickTrack(): Promise<SimTrack | null> {
  const res = await pool.query(
    `SELECT platform_id, platform_name, id AS track_id,
            latest_lon AS lon, latest_lat AS lat,
            COALESCE(latest_altitude, 300) AS altitude
     FROM v_track_summary
     WHERE status = 'active'
       AND latest_lon IS NOT NULL
       AND latest_lat IS NOT NULL
     ORDER BY
       CASE WHEN platform_name = 'UAV-001' THEN 0 ELSE 1 END,
       latest_time DESC NULLS LAST
     LIMIT 1`
  );
  return res.rows[0] ?? null;
}

async function isInsideArea(lon: number, lat: number, areaId: string): Promise<boolean> {
  const res = await pool.query(
    `SELECT ST_Intersects(geom, ST_SetSRID(ST_MakePoint($1, $2), 4326)) AS hit
     FROM areas WHERE id = $3`,
    [lon, lat, areaId]
  );
  return Boolean(res.rows[0]?.hit);
}

async function hasOpenAreaAlert(trackId: string, areaId: string): Promise<boolean> {
  const res = await pool.query(
    `SELECT 1
     FROM alerts al
     JOIN events e ON e.id = al.event_id
     WHERE e.track_id = $1
       AND e.area_id = $2
       AND al.status IN ('new', 'ack')
     LIMIT 1`,
    [trackId, areaId]
  );
  return res.rows.length > 0;
}

/** A point just outside the area bbox so the next inside point counts as entry. */
async function pointOutsideArea(areaId: string): Promise<{ lon: number; lat: number }> {
  const res = await pool.query(
    `SELECT ST_X(ST_Centroid(geom)) AS clon,
            ST_Y(ST_Centroid(geom)) AS clat,
            ST_XMin(geom) AS xmin,
            ST_YMin(geom) AS ymin
     FROM areas WHERE id = $1`,
    [areaId]
  );
  const row = res.rows[0];
  return {
    lon: Number(row.xmin) - 0.4,
    lat: Number(row.ymin) - 0.4,
  };
}

function stepToward(
  lon: number,
  lat: number,
  targetLon: number,
  targetLat: number,
  maxStepDeg = 1.8
) {
  const dLon = targetLon - lon;
  const dLat = targetLat - lat;
  const dist = Math.hypot(dLon, dLat);
  if (dist < 0.05) {
    return {
      lon: targetLon + (Math.random() - 0.5) * 0.04,
      lat: targetLat + (Math.random() - 0.5) * 0.04,
      heading: 0,
      arrived: true,
    };
  }
  const step = Math.min(maxStepDeg, Math.max(0.25, dist * 0.35));
  const ratio = step / dist;
  const nLon = lon + dLon * ratio;
  const nLat = lat + dLat * ratio;
  const heading = ((Math.atan2(dLon, dLat) * 180) / Math.PI + 360) % 360;
  return { lon: nLon, lat: nLat, heading, arrived: false };
}

async function emitDetection(input: {
  platform_id: string;
  sensor_id: string;
  lon: number;
  lat: number;
  altitude: number;
  speed: number;
  heading: number;
}) {
  const { track, point } = await processDetection({
    ...input,
    confidence: 0.92,
  });
  if (track && point) {
    await evaluateTrackPoint(track, point);
    broadcast('track:update', track);
  }
  return { track, point };
}

/**
 * If the track is already inside the zone but never raised an open alert,
 * force outside → inside so entry-based rules fire once.
 */
async function forceEntryIfNeeded(
  track: SimTrack,
  target: SimTarget,
  sensorId: string
): Promise<boolean> {
  const inside = await isInsideArea(Number(track.lon), Number(track.lat), target.area_id);
  if (!inside) return false;
  if (await hasOpenAreaAlert(track.track_id, target.area_id)) return true;

  const outside = await pointOutsideArea(target.area_id);
  await emitDetection({
    platform_id: track.platform_id,
    sensor_id: sensorId,
    lon: outside.lon,
    lat: outside.lat,
    altitude: Number(track.altitude) || 300,
    speed: 160,
    heading: 135,
  });
  await emitDetection({
    platform_id: track.platform_id,
    sensor_id: sensorId,
    lon: Number(target.lon),
    lat: Number(target.lat),
    altitude: Number(track.altitude) || 300,
    speed: 90,
    heading: 90,
  });
  console.log(`Track simulation: forced area entry into ${target.area_name}`);
  return true;
}

async function tick() {
  const target = await pickTarget();
  if (!target) return { ok: false, reason: 'no_enabled_area_rule' as const };

  const track = await pickTrack();
  if (!track) return { ok: false, reason: 'no_active_track' as const };

  const sensorId = await getSensorId();
  if (!sensorId) return { ok: false, reason: 'no_sensor' as const };

  if (await forceEntryIfNeeded(track, target, sensorId)) {
    return {
      ok: true,
      mode: 'forced_entry' as const,
      area: target.area_name,
      platform: track.platform_name,
    };
  }

  const next = stepToward(
    Number(track.lon),
    Number(track.lat),
    Number(target.lon),
    Number(target.lat)
  );

  await emitDetection({
    platform_id: track.platform_id,
    sensor_id: sensorId,
    lon: next.lon,
    lat: next.lat,
    altitude: Number(track.altitude) || 300,
    speed: next.arrived ? 60 : 180,
    heading: next.heading,
  });

  return {
    ok: true,
    mode: next.arrived ? 'inside' as const : 'approaching' as const,
    area: target.area_name,
    platform: track.platform_name,
    lon: next.lon,
    lat: next.lat,
  };
}

/** One-shot: ensure the preferred track enters the preferred alert area. */
export async function triggerAreaEntryNow() {
  const target = await pickTarget();
  if (!target) throw new Error('没有已启用的区域告警规则');

  const track = await pickTrack();
  if (!track) throw new Error('没有可用的活动轨迹');

  const sensorId = await getSensorId();
  if (!sensorId) throw new Error('没有可用的传感器');

  // Always do outside → inside so entry rules fire even if already inside.
  const outside = await pointOutsideArea(target.area_id);
  await emitDetection({
    platform_id: track.platform_id,
    sensor_id: sensorId,
    lon: outside.lon,
    lat: outside.lat,
    altitude: Number(track.altitude) || 300,
    speed: 160,
    heading: 135,
  });
  await emitDetection({
    platform_id: track.platform_id,
    sensor_id: sensorId,
    lon: Number(target.lon),
    lat: Number(target.lat),
    altitude: Number(track.altitude) || 300,
    speed: 90,
    heading: 90,
  });

  return {
    ok: true,
    area: target.area_name,
    platform: track.platform_name,
    message: `${track.platform_name} 已模拟进入 ${target.area_name}`,
  };
}

/**
 * Continuously move an active track (UAV-001 preferred) toward the centroid of
 * an enabled area-alert zone so area-entry rules can fire for demos.
 */
export function startTrackSimulation(intervalMs = 4000) {
  if (simInterval) return;
  if (process.env.ENABLE_TRACK_SIMULATION === 'false') {
    console.log('Track simulation disabled (ENABLE_TRACK_SIMULATION=false)');
    return;
  }

  console.log(`Track simulation started (interval=${intervalMs}ms)`);
  setTimeout(() => {
    tick().catch((err) => console.warn('Track simulation tick failed:', err.message));
  }, 1500);

  simInterval = setInterval(() => {
    tick().catch((err) => console.warn('Track simulation tick failed:', err.message));
  }, intervalMs);
}

export function stopTrackSimulation() {
  if (simInterval) {
    clearInterval(simInterval);
    simInterval = null;
  }
}
