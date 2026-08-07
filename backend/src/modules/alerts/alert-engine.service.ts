import { pool } from '../../db';
import { createEvent } from './events.service';
import { createAlert, getAlertDetails } from './alerts.service';
import { listRules } from './alert-rules.service';
import { broadcast } from '../websocket/websocket.service';

interface TrackPoint {
  id: string;
  track_id: string;
  timestamp: string;
  lon: number;
  lat: number;
  altitude: number;
  speed?: number;
  heading?: number;
}

interface TrackSummary {
  id: string;
  platform_id: string;
  platform_name: string;
}

interface IotData {
  id: string;
  sensor_id: string;
  sensor_name?: string;
  timestamp: string;
  lon?: number | null;
  lat?: number | null;
  value_json: Record<string, any>;
}

/**
 * Fire area rules only on entry (previous point outside / none) and skip if an
 * unresolved alert already exists for the same track + area + rule.
 */
export async function evaluateTrackPoint(track: TrackSummary, point: TrackPoint) {
  const res = await pool.query(
    `WITH prev AS (
       SELECT geom
       FROM track_points
       WHERE track_id = $3
         AND id <> $4
       ORDER BY timestamp DESC
       LIMIT 1
     )
     SELECT r.id AS rule_id, r.name AS rule_name, r.severity,
            a.id AS area_id, a.name AS area_name
     FROM alert_rules r
     JOIN areas a ON a.id = r.area_id
     WHERE r.rule_type = 'area'
       AND r.enabled = true
       AND ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint($1, $2), 4326))
       AND (
         NOT EXISTS (SELECT 1 FROM prev)
         OR NOT ST_Intersects(a.geom, (SELECT geom FROM prev))
       )
       AND NOT EXISTS (
         SELECT 1
         FROM alerts al
         JOIN events e ON e.id = al.event_id
         WHERE al.rule_id = r.id
           AND e.track_id = $3
           AND e.area_id = a.id
           AND al.status IN ('new', 'ack')
       )`,
    [point.lon, point.lat, point.track_id, point.id]
  );

  for (const rule of res.rows) {
    const event = await createEvent({
      event_type: 'area_entry',
      severity: rule.severity,
      timestamp: point.timestamp,
      lon: point.lon,
      lat: point.lat,
      track_id: point.track_id,
      area_id: rule.area_id,
      platform_id: track.platform_id,
      description: `${track.platform_name} 进入 ${rule.area_name}`,
      payload: { rule_id: rule.rule_id, rule_name: rule.rule_name },
    });

    const alert = await createAlert(event.id, rule.rule_id, rule.severity);
    const details = await getAlertDetails(alert.id);
    broadcast('alert:new', details || {
      ...alert,
      rule_name: rule.rule_name,
      rule_type: 'area',
      event_type: event.event_type,
      description: event.description,
      event_lat: point.lat,
      event_lng: point.lon,
      area_id: rule.area_id,
      rule_area_id: rule.area_id,
    });
  }
}

function getValue(obj: Record<string, any>, path: string): any {
  return path.split('.').reduce((acc, key) => (acc ? acc[key] : undefined), obj);
}

function compare(value: number, operator: string, threshold: number): boolean {
  switch (operator) {
    case '>': return value > threshold;
    case '>=': return value >= threshold;
    case '<': return value < threshold;
    case '<=': return value <= threshold;
    case '=': return value === threshold;
    case '!=': return value !== threshold;
    default: return false;
  }
}

export async function evaluateIotData(data: IotData) {
  const rules = await listRules({ rule_type: 'custom', enabled: true });

  for (const rule of rules) {
    const { path, operator, threshold } = rule.conditions || {};
    if (!path || !operator || threshold === undefined) continue;

    const raw = getValue(data.value_json, path);
    if (raw == null) continue;

    const value = Number(raw);
    if (Number.isNaN(value)) continue;

    if (compare(value, operator, Number(threshold))) {
      const event = await createEvent({
        event_type: 'iot_threshold',
        severity: rule.severity,
        timestamp: data.timestamp,
        lon: data.lon,
        lat: data.lat,
        sensor_id: data.sensor_id,
        description: `${rule.name} 触发：${path} = ${value} ${operator} ${threshold}`,
        payload: { value, path, operator, threshold },
      });

      const alert = await createAlert(event.id, rule.id, rule.severity);
      const details = await getAlertDetails(alert.id);
      broadcast('alert:new', details || {
        ...alert,
        rule_name: rule.name,
        rule_type: rule.rule_type,
        event_type: event.event_type,
        description: event.description,
        event_lat: data.lat ?? null,
        event_lng: data.lon ?? null,
        area_id: null,
        rule_area_id: rule.area_id,
      });
    }
  }
}
