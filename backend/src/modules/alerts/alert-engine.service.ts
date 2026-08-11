import { pool } from '../../db';
import { createEvent } from './events.service';
import { createAlert, getAlertDetails } from './alerts.service';
import { listRules, type AlertRule } from './alert-rules.service';
import { broadcast } from '../websocket/websocket.service';
import { recordWatchlistHitsFromAlert } from '../watchlists/watchlists.service';
import { ensureAlertEvent, upsertObjectLink } from '../ontology/ontology.service';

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

export interface ObjectGeoSubject {
  objectId: string;
  name: string;
  type: string;
  lon: number;
  lat: number;
  timestamp?: string;
}

type AreaMode = 'enter' | 'leave' | 'dwell';

function areaMode(conditions: Record<string, any> | null | undefined): AreaMode {
  const raw = String(conditions?.mode || conditions?.type || 'enter')
    .trim()
    .toLowerCase();
  if (raw === 'leave' || raw === 'exit') return 'leave';
  if (raw === 'dwell' || raw === 'loiter' || raw === 'stay') return 'dwell';
  return 'enter';
}

function dwellMinutes(conditions: Record<string, any> | null | undefined): number {
  const n = Number(conditions?.minutes ?? conditions?.dwell_minutes ?? 10);
  if (!Number.isFinite(n)) return 10;
  return Math.min(24 * 60, Math.max(1, Math.round(n)));
}

function approachMeters(conditions: Record<string, any> | null | undefined): number {
  const n = Number(conditions?.distance_meters ?? conditions?.distanceMeters ?? 2000);
  if (!Number.isFinite(n)) return 2000;
  return Math.min(50_000, Math.max(50, Math.round(n)));
}

function cooldownMinutes(conditions: Record<string, any> | null | undefined): number {
  const n = Number(conditions?.cooldown_minutes ?? conditions?.cooldownMinutes ?? 30);
  if (!Number.isFinite(n)) return 30;
  return Math.min(24 * 60, Math.max(1, Math.round(n)));
}

async function hasOpenAlert(opts: {
  ruleId: string;
  trackId?: string | null;
  areaId?: string | null;
  eventType?: string;
  objectId?: string | null;
  peerObjectId?: string | null;
}): Promise<boolean> {
  const params: any[] = [opts.ruleId];
  const clauses = [`al.rule_id = $1`, `al.status IN ('new', 'ack')`];

  if (opts.trackId) {
    params.push(opts.trackId);
    clauses.push(`e.track_id = $${params.length}`);
  }
  if (opts.areaId) {
    params.push(opts.areaId);
    clauses.push(`e.area_id = $${params.length}`);
  }
  if (opts.eventType) {
    params.push(opts.eventType);
    clauses.push(`e.event_type = $${params.length}`);
  }
  if (opts.objectId) {
    params.push(opts.objectId);
    clauses.push(`COALESCE(e.payload->>'object_id','') = $${params.length}`);
  }
  if (opts.peerObjectId) {
    params.push(opts.peerObjectId);
    clauses.push(`COALESCE(e.payload->>'peer_object_id','') = $${params.length}`);
  }

  const res = await pool.query(
    `SELECT 1
     FROM alerts al
     JOIN events e ON e.id = al.event_id
     WHERE ${clauses.join(' AND ')}
     LIMIT 1`,
    params
  );
  return Boolean(res.rows[0]);
}

async function emitGeoAlert(opts: {
  rule: { id: string; name: string; severity: number; rule_type: string };
  eventType: string;
  description: string;
  lon: number;
  lat: number;
  timestamp?: string;
  trackId?: string | null;
  platformId?: string | null;
  areaId?: string | null;
  payload?: Record<string, any>;
}) {
  const event = await createEvent({
    event_type: opts.eventType,
    severity: opts.rule.severity,
    timestamp: opts.timestamp,
    lon: opts.lon,
    lat: opts.lat,
    track_id: opts.trackId || undefined,
    area_id: opts.areaId || undefined,
    platform_id: opts.platformId || undefined,
    description: opts.description,
    payload: {
      rule_id: opts.rule.id,
      rule_name: opts.rule.name,
      ...(opts.payload || {}),
    },
  });

  const alert = await createAlert(event.id, opts.rule.id, opts.rule.severity);
  const details = await getAlertDetails(alert.id);
  const payload = details || {
    ...alert,
    rule_name: opts.rule.name,
    rule_type: opts.rule.rule_type,
    event_type: event.event_type,
    description: event.description,
    event_lat: opts.lat,
    event_lng: opts.lon,
    area_id: opts.areaId || null,
    rule_area_id: opts.areaId || null,
  };
  broadcast('alert:new', payload);

  try {
    const objectIds: string[] = [];
    const p = opts.payload || {};
    if (p.object_id) objectIds.push(String(p.object_id));
    if (p.peer_object_id) objectIds.push(String(p.peer_object_id));
    if (details?.area_object_id) objectIds.push(String(details.area_object_id));
    if (opts.platformId) {
      const alias = await pool.query(
        `SELECT object_id FROM object_aliases
         WHERE scheme IN ('platform', 'mmsi') AND value = $1
         LIMIT 1`,
        [String(opts.platformId)]
      );
      if (alias.rows[0]?.object_id) objectIds.push(String(alias.rows[0].object_id));
    }
    await recordWatchlistHitsFromAlert({
      alertId: alert.id,
      ruleId: opts.rule.id,
      areaId: opts.areaId || null,
      objectIds,
      summary: opts.description,
      detail: {
        eventType: opts.eventType,
        ruleName: opts.rule.name,
        severity: opts.rule.severity,
        lon: opts.lon,
        lat: opts.lat,
      },
    });

    // Ontology: alert event ↔ subject objects (related_alert).
    const uniqIds = [...new Set(objectIds.map(String).filter(Boolean))];
    if (uniqIds.length) {
      const alertObjId = await ensureAlertEvent({
        id: alert.id,
        title: opts.rule.name,
        description: opts.description,
        severity: opts.rule.severity,
      });
      if (alertObjId) {
        for (const oid of uniqIds) {
          await upsertObjectLink(alertObjId, oid, 'related_alert', {
            confidence: 0.9,
            props: { source: 'alert_engine', alertId: alert.id },
          });
        }
      }
    }
  } catch (err: any) {
    console.warn('[alert-engine] watchlist hit failed', err?.message || err);
  }

  return alert;
}

async function upsertRuleState(opts: {
  ruleId: string;
  subjectKey: string;
  areaId?: string | null;
  peerObjectId?: string | null;
  inside: boolean;
  enteredAt?: string | null;
  fired?: boolean;
  props?: Record<string, any>;
}) {
  await pool.query(
    `INSERT INTO alert_rule_state (
       rule_id, subject_key, area_id, peer_object_id, inside, entered_at, last_fired_at, props, updated_at
     ) VALUES (
       $1, $2, $3, $4, $5,
       CASE WHEN $5 THEN COALESCE($6::timestamptz, NOW()) ELSE NULL END,
       CASE WHEN $7 THEN NOW() ELSE NULL END,
       COALESCE($8::jsonb, '{}'::jsonb),
       NOW()
     )
     ON CONFLICT (rule_id, subject_key) DO UPDATE SET
       area_id = EXCLUDED.area_id,
       peer_object_id = COALESCE(EXCLUDED.peer_object_id, alert_rule_state.peer_object_id),
       inside = EXCLUDED.inside,
       entered_at = CASE
         WHEN EXCLUDED.inside AND NOT alert_rule_state.inside THEN COALESCE($6::timestamptz, NOW())
         WHEN EXCLUDED.inside THEN COALESCE(alert_rule_state.entered_at, COALESCE($6::timestamptz, NOW()))
         ELSE NULL
       END,
       last_fired_at = CASE
         WHEN $7 THEN NOW()
         ELSE alert_rule_state.last_fired_at
       END,
       props = alert_rule_state.props || EXCLUDED.props,
       updated_at = NOW()`,
    [
      opts.ruleId,
      opts.subjectKey,
      opts.areaId || null,
      opts.peerObjectId || null,
      opts.inside,
      opts.enteredAt || null,
      Boolean(opts.fired),
      JSON.stringify(opts.props || {}),
    ]
  );
}

async function getRuleState(ruleId: string, subjectKey: string) {
  const res = await pool.query(
    `SELECT rule_id, subject_key, area_id, peer_object_id, inside, entered_at, last_fired_at, props
     FROM alert_rule_state
     WHERE rule_id = $1 AND subject_key = $2`,
    [ruleId, subjectKey]
  );
  return res.rows[0] || null;
}

/** Area enter: current inside, previous outside/none. */
async function fireAreaEnterForTrack(track: TrackSummary, point: TrackPoint, rule: AlertRule & { area_name?: string }) {
  if (!rule.area_id) return;
  const open = await hasOpenAlert({
    ruleId: rule.id,
    trackId: track.id,
    areaId: rule.area_id,
    eventType: 'area_entry',
  });
  if (open) return;

  const res = await pool.query(
    `WITH prev AS (
       SELECT geom
       FROM track_points
       WHERE track_id = $3 AND id <> $4
       ORDER BY timestamp DESC
       LIMIT 1
     )
     SELECT a.id AS area_id, a.name AS area_name
     FROM areas a
     WHERE a.id = $5
       AND ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint($1, $2), 4326))
       AND (
         NOT EXISTS (SELECT 1 FROM prev)
         OR NOT ST_Intersects(a.geom, (SELECT geom FROM prev))
       )`,
    [point.lon, point.lat, point.track_id, point.id, rule.area_id]
  );
  if (!res.rows[0]) return;

  const areaName = res.rows[0].area_name as string;
  await emitGeoAlert({
    rule,
    eventType: 'area_entry',
    description: `${track.platform_name} 进入 ${areaName}`,
    lon: point.lon,
    lat: point.lat,
    timestamp: point.timestamp,
    trackId: point.track_id,
    platformId: track.platform_id,
    areaId: rule.area_id,
    payload: { mode: 'enter' },
  });
  await upsertRuleState({
    ruleId: rule.id,
    subjectKey: `track:${track.id}`,
    areaId: rule.area_id,
    inside: true,
    enteredAt: point.timestamp,
    fired: true,
  });
}

/** Area leave: current outside, previous inside. */
async function fireAreaLeaveForTrack(track: TrackSummary, point: TrackPoint, rule: AlertRule) {
  if (!rule.area_id) return;
  const open = await hasOpenAlert({
    ruleId: rule.id,
    trackId: track.id,
    areaId: rule.area_id,
    eventType: 'area_leave',
  });
  if (open) return;

  const res = await pool.query(
    `WITH prev AS (
       SELECT geom
       FROM track_points
       WHERE track_id = $3 AND id <> $4
       ORDER BY timestamp DESC
       LIMIT 1
     )
     SELECT a.id AS area_id, a.name AS area_name
     FROM areas a
     WHERE a.id = $5
       AND EXISTS (SELECT 1 FROM prev)
       AND ST_Intersects(a.geom, (SELECT geom FROM prev))
       AND NOT ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint($1, $2), 4326))`,
    [point.lon, point.lat, point.track_id, point.id, rule.area_id]
  );
  if (!res.rows[0]) return;

  const areaName = res.rows[0].area_name as string;
  await emitGeoAlert({
    rule,
    eventType: 'area_leave',
    description: `${track.platform_name} 离开 ${areaName}`,
    lon: point.lon,
    lat: point.lat,
    timestamp: point.timestamp,
    trackId: point.track_id,
    platformId: track.platform_id,
    areaId: rule.area_id,
    payload: { mode: 'leave' },
  });
  await upsertRuleState({
    ruleId: rule.id,
    subjectKey: `track:${track.id}`,
    areaId: rule.area_id,
    inside: false,
    fired: true,
  });
}

/** Dwell: remain inside ≥ N minutes; fire once per sojourn. */
async function fireAreaDwellForTrack(track: TrackSummary, point: TrackPoint, rule: AlertRule) {
  if (!rule.area_id) return;
  const minutes = dwellMinutes(rule.conditions);
  const subjectKey = `track:${track.id}`;

  const insideRes = await pool.query(
    `SELECT a.name AS area_name,
            ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint($1, $2), 4326)) AS inside
     FROM areas a
     WHERE a.id = $3`,
    [point.lon, point.lat, rule.area_id]
  );
  const row = insideRes.rows[0];
  if (!row) return;
  const inside = Boolean(row.inside);
  const areaName = row.area_name as string;
  const state = await getRuleState(rule.id, subjectKey);

  if (!inside) {
    if (state?.inside) {
      await upsertRuleState({
        ruleId: rule.id,
        subjectKey,
        areaId: rule.area_id,
        inside: false,
      });
    }
    return;
  }

  // Just entered or continue inside.
  if (!state?.inside) {
    await upsertRuleState({
      ruleId: rule.id,
      subjectKey,
      areaId: rule.area_id,
      inside: true,
      enteredAt: point.timestamp,
    });
    return;
  }

  const enteredAt = state.entered_at ? new Date(state.entered_at).getTime() : NaN;
  const now = point.timestamp ? new Date(point.timestamp).getTime() : Date.now();
  if (!Number.isFinite(enteredAt) || now - enteredAt < minutes * 60_000) return;

  // Already fired this sojourn?
  if (state.last_fired_at) {
    const firedAt = new Date(state.last_fired_at).getTime();
    if (Number.isFinite(firedAt) && firedAt >= enteredAt) return;
  }

  const open = await hasOpenAlert({
    ruleId: rule.id,
    trackId: track.id,
    areaId: rule.area_id,
    eventType: 'area_dwell',
  });
  if (open) return;

  await emitGeoAlert({
    rule,
    eventType: 'area_dwell',
    description: `${track.platform_name} 在 ${areaName} 驻留 ≥ ${minutes} 分钟`,
    lon: point.lon,
    lat: point.lat,
    timestamp: point.timestamp,
    trackId: point.track_id,
    platformId: track.platform_id,
    areaId: rule.area_id,
    payload: { mode: 'dwell', minutes },
  });
  await upsertRuleState({
    ruleId: rule.id,
    subjectKey,
    areaId: rule.area_id,
    inside: true,
    enteredAt: state.entered_at,
    fired: true,
  });
}

/**
 * Fire area rules for track detections (enter / leave / dwell via conditions.mode).
 */
export async function evaluateTrackPoint(track: TrackSummary, point: TrackPoint) {
  const rules = await listRules({ rule_type: 'area', enabled: true });
  for (const rule of rules) {
    if (!rule.area_id) continue;
    const mode = areaMode(rule.conditions);
    try {
      if (mode === 'enter') await fireAreaEnterForTrack(track, point, rule);
      else if (mode === 'leave') await fireAreaLeaveForTrack(track, point, rule);
      else if (mode === 'dwell') await fireAreaDwellForTrack(track, point, rule);
    } catch (err: any) {
      console.warn('[alert-engine] area rule failed', rule.id, err?.message);
    }
  }
}

/** Object-based area geo (AIS vessels / aircraft ontology). Uses rule_state as prev. */
async function pointInArea(lon: number, lat: number, areaId: string) {
  const res = await pool.query(
    `SELECT a.name AS area_name,
            ST_Intersects(a.geom, ST_SetSRID(ST_MakePoint($1, $2), 4326)) AS inside
     FROM areas a
     WHERE a.id = $3`,
    [lon, lat, areaId]
  );
  return res.rows[0] || null;
}

async function evaluateAreaRulesForObject(subject: ObjectGeoSubject) {
  const rules = await listRules({ rule_type: 'area', enabled: true });
  const subjectKey = `object:${subject.objectId}`;
  const ts = subject.timestamp || new Date().toISOString();

  for (const rule of rules) {
    if (!rule.area_id) continue;
    const mode = areaMode(rule.conditions);
    try {
      const geo = await pointInArea(subject.lon, subject.lat, rule.area_id);
      if (!geo) continue;
      const areaName = geo.area_name as string;
      const curInside = Boolean(geo.inside);
      const state = await getRuleState(rule.id, subjectKey);
      const wasInside = Boolean(state?.inside);

      if (mode === 'enter') {
        if (!curInside) {
          if (wasInside) {
            await upsertRuleState({
              ruleId: rule.id,
              subjectKey,
              areaId: rule.area_id,
              inside: false,
            });
          }
          continue;
        }
        if (wasInside) continue;
        const open = await hasOpenAlert({
          ruleId: rule.id,
          areaId: rule.area_id,
          eventType: 'area_entry',
          objectId: subject.objectId,
        });
        if (open) {
          await upsertRuleState({
            ruleId: rule.id,
            subjectKey,
            areaId: rule.area_id,
            inside: true,
            enteredAt: ts,
          });
          continue;
        }
        await emitGeoAlert({
          rule,
          eventType: 'area_entry',
          description: `${subject.name} 进入 ${areaName}`,
          lon: subject.lon,
          lat: subject.lat,
          timestamp: ts,
          areaId: rule.area_id,
          payload: { mode: 'enter', object_id: subject.objectId, object_type: subject.type },
        });
        await upsertRuleState({
          ruleId: rule.id,
          subjectKey,
          areaId: rule.area_id,
          inside: true,
          enteredAt: ts,
          fired: true,
        });
      } else if (mode === 'leave') {
        if (curInside) {
          if (!wasInside) {
            await upsertRuleState({
              ruleId: rule.id,
              subjectKey,
              areaId: rule.area_id,
              inside: true,
              enteredAt: ts,
            });
          }
          continue;
        }
        if (!wasInside) continue;
        const open = await hasOpenAlert({
          ruleId: rule.id,
          areaId: rule.area_id,
          eventType: 'area_leave',
          objectId: subject.objectId,
        });
        if (open) {
          await upsertRuleState({
            ruleId: rule.id,
            subjectKey,
            areaId: rule.area_id,
            inside: false,
          });
          continue;
        }
        await emitGeoAlert({
          rule,
          eventType: 'area_leave',
          description: `${subject.name} 离开 ${areaName}`,
          lon: subject.lon,
          lat: subject.lat,
          timestamp: ts,
          areaId: rule.area_id,
          payload: { mode: 'leave', object_id: subject.objectId, object_type: subject.type },
        });
        await upsertRuleState({
          ruleId: rule.id,
          subjectKey,
          areaId: rule.area_id,
          inside: false,
          fired: true,
        });
      } else if (mode === 'dwell') {
        const minutes = dwellMinutes(rule.conditions);
        if (!curInside) {
          if (wasInside) {
            await upsertRuleState({
              ruleId: rule.id,
              subjectKey,
              areaId: rule.area_id,
              inside: false,
            });
          }
          continue;
        }
        if (!wasInside) {
          await upsertRuleState({
            ruleId: rule.id,
            subjectKey,
            areaId: rule.area_id,
            inside: true,
            enteredAt: ts,
          });
          continue;
        }
        const enteredAt = state?.entered_at ? new Date(state.entered_at).getTime() : NaN;
        const now = new Date(ts).getTime();
        if (!Number.isFinite(enteredAt) || now - enteredAt < minutes * 60_000) continue;
        if (state?.last_fired_at) {
          const firedAt = new Date(state.last_fired_at).getTime();
          if (Number.isFinite(firedAt) && firedAt >= enteredAt) continue;
        }
        const open = await hasOpenAlert({
          ruleId: rule.id,
          areaId: rule.area_id,
          eventType: 'area_dwell',
          objectId: subject.objectId,
        });
        if (open) continue;
        await emitGeoAlert({
          rule,
          eventType: 'area_dwell',
          description: `${subject.name} 在 ${areaName} 驻留 ≥ ${minutes} 分钟`,
          lon: subject.lon,
          lat: subject.lat,
          timestamp: ts,
          areaId: rule.area_id,
          payload: {
            mode: 'dwell',
            minutes,
            object_id: subject.objectId,
            object_type: subject.type,
          },
        });
        await upsertRuleState({
          ruleId: rule.id,
          subjectKey,
          areaId: rule.area_id,
          inside: true,
          enteredAt: state?.entered_at,
          fired: true,
        });
      }
    } catch (err: any) {
      console.warn('[alert-engine] object area rule failed', rule.id, err?.message);
    }
  }
}

/**
 * Vessel ↔ facility proximity (PostGIS ST_DWithin geography meters).
 * rule_type = 'proximity', conditions.distance_meters / peer_types / cooldown_minutes.
 */
export async function evaluateProximityRules(subject: ObjectGeoSubject) {
  const rules = await listRules({ rule_type: 'proximity', enabled: true });
  if (!rules.length) return;

  const subjectTypesDefault = ['vessel'];
  for (const rule of rules) {
    try {
      const cond = rule.conditions || {};
      const subjectTypes: string[] = Array.isArray(cond.subject_types)
        ? cond.subject_types.map((x: any) => String(x).toLowerCase())
        : subjectTypesDefault;
      if (subjectTypes.length && !subjectTypes.includes(String(subject.type || '').toLowerCase())) {
        continue;
      }

      const peerTypes: string[] = Array.isArray(cond.peer_types)
        ? cond.peer_types.map((x: any) => String(x).toLowerCase())
        : ['facility'];
      const peerIds: string[] = Array.isArray(cond.peer_object_ids)
        ? cond.peer_object_ids.map((x: any) => String(x))
        : cond.peer_object_id
          ? [String(cond.peer_object_id)]
          : [];
      const meters = approachMeters(cond);
      const cooldown = cooldownMinutes(cond);

      const params: any[] = [subject.objectId, subject.lon, subject.lat, meters];
      let peerFilter = `o.type = ANY($${params.length + 1}::text[])`;
      params.push(peerTypes.length ? peerTypes : ['facility']);
      if (peerIds.length) {
        params.push(peerIds);
        peerFilter += ` AND o.id = ANY($${params.length}::uuid[])`;
      }

      // Degree prefilter (~1° ≈ 111km) then geography refine.
      const deg = Math.min(0.5, Math.max(0.002, meters / 100_000));
      params.push(deg);

      const hits = await pool.query(
        `SELECT o.id, o.name, o.type,
                ST_Distance(
                  o.geom::geography,
                  ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography
                ) AS distance_meters
         FROM objects o
         WHERE o.id <> $1
           AND o.status NOT IN ('archived', 'merged')
           AND o.geom IS NOT NULL
           AND ${peerFilter}
           AND o.geom && ST_Expand(ST_SetSRID(ST_MakePoint($2, $3), 4326), $${params.length})
           AND ST_DWithin(
             o.geom::geography,
             ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
             $4
           )
         ORDER BY distance_meters ASC
         LIMIT 5`,
        params
      );

      for (const peer of hits.rows) {
        const peerId = String(peer.id);
        const dist = Number(peer.distance_meters);
        const latchKey = `object:${subject.objectId}|peer:${peerId}`;
        const state = await getRuleState(rule.id, latchKey);
        if (state?.last_fired_at) {
          const last = new Date(state.last_fired_at).getTime();
          if (Number.isFinite(last) && Date.now() - last < cooldown * 60_000) continue;
        }
        const open = await hasOpenAlert({
          ruleId: rule.id,
          eventType: 'vessel_facility_approach',
          objectId: subject.objectId,
          peerObjectId: peerId,
        });
        if (open) continue;

        const peerName = peer.name || peerId.slice(0, 8);
        await emitGeoAlert({
          rule,
          eventType: 'vessel_facility_approach',
          description: `${subject.name} 接近 ${peerName}（${Math.round(dist)} m）`,
          lon: subject.lon,
          lat: subject.lat,
          timestamp: subject.timestamp,
          payload: {
            mode: 'approach',
            object_id: subject.objectId,
            object_type: subject.type,
            peer_object_id: peerId,
            peer_name: peerName,
            peer_type: peer.type,
            distance_meters: Math.round(dist),
            threshold_meters: meters,
          },
        });
        await upsertRuleState({
          ruleId: rule.id,
          subjectKey: latchKey,
          peerObjectId: peerId,
          inside: true,
          fired: true,
          props: { distance_meters: Math.round(dist) },
        });
      }
    } catch (err: any) {
      console.warn('[alert-engine] proximity rule failed', rule.id, err?.message);
    }
  }
}

const lastObjectGeoEval = new Map<string, number>();
const OBJECT_GEO_MIN_MS = 45_000;

/**
 * Evaluate geo rules for an ontology object (AIS vessel preferred).
 * Throttled per object to keep AIS ingest cheap.
 */
export async function evaluateObjectGeo(subject: ObjectGeoSubject) {
  if (!subject?.objectId) return;
  if (!Number.isFinite(subject.lon) || !Number.isFinite(subject.lat)) return;
  const now = Date.now();
  const prev = lastObjectGeoEval.get(subject.objectId) || 0;
  if (now - prev < OBJECT_GEO_MIN_MS) return;
  lastObjectGeoEval.set(subject.objectId, now);

  await evaluateAreaRulesForObject(subject);
  await evaluateProximityRules(subject);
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
      try {
        await recordWatchlistHitsFromAlert({
          alertId: alert.id,
          ruleId: rule.id,
          areaId: rule.area_id || null,
          summary: event.description || rule.name,
          detail: { eventType: 'iot_threshold', path, value },
        });
      } catch (err: any) {
        console.warn('[alert-engine] watchlist hit (iot) failed', err?.message || err);
      }
    }
  }
}
