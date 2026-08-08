import { pool } from '../../db';

export interface AlertWithDetails {
  id: string;
  rule_id: string;
  event_id: string;
  severity: number;
  status: string;
  created_at: string;
  acked_by: string | null;
  acked_at: string | null;
  resolved_at: string | null;
  rule_name: string;
  rule_type: string;
  event_type: string;
  description: string;
  area_id: string | null;
  rule_area_id: string | null;
  event_lat: number | null;
  event_lng: number | null;
  area_object_id: string | null;
  sla_ack_minutes: number | null;
  sla_resolve_minutes: number | null;
  sop_template_id: string | null;
}

export async function listAlerts(
  status?: string,
  before?: string,
  objectId?: string
): Promise<AlertWithDetails[]> {
  const params: any[] = [];
  const clauses: string[] = [];
  if (status) {
    params.push(status);
    clauses.push(`a.status = $${params.length}`);
  }
  if (before) {
    params.push(before);
    clauses.push(`a.created_at <= $${params.length}::timestamptz`);
  }
  if (objectId) {
    params.push(objectId);
    const p = params.length;
    // Match: area alias → this object; OR related_alert link; OR task on this object; OR this object is the alert entity.
    clauses.push(`(
      ao.object_id = $${p}
      OR EXISTS (
        SELECT 1 FROM object_aliases aa
        WHERE aa.scheme = 'alert' AND aa.value = a.id::text AND aa.object_id = $${p}
      )
      OR EXISTS (
        SELECT 1 FROM object_aliases aa
        JOIN object_links l
          ON l.rel_type = 'related_alert'
         AND l.valid_to IS NULL
         AND (
           (l.src_id = aa.object_id AND l.dst_id = $${p})
           OR (l.dst_id = aa.object_id AND l.src_id = $${p})
         )
        WHERE aa.scheme = 'alert' AND aa.value = a.id::text
      )
      OR EXISTS (
        SELECT 1 FROM tasks t
        WHERE t.alert_id = a.id AND t.object_id = $${p}
      )
    )`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const res = await pool.query(
    `SELECT a.id, a.rule_id, a.event_id, a.severity, a.status,
            a.created_at, a.acked_by, a.acked_at, a.resolved_at,
            r.name AS rule_name, r.rule_type, r.area_id AS rule_area_id,
            r.sla_ack_minutes, r.sla_resolve_minutes, r.sop_template_id,
            e.event_type, e.description, e.area_id,
            ST_Y(e.geom::geometry) AS event_lat,
            ST_X(e.geom::geometry) AS event_lng,
            ao.object_id AS area_object_id
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     LEFT JOIN object_aliases ao
       ON ao.scheme = 'area'
      AND ao.value = COALESCE(e.area_id, r.area_id)::text
     ${where}
     ORDER BY a.created_at DESC
     LIMIT 100`,
    params
  );
  return res.rows.map(mapAlertRow);
}

function mapAlertRow(row: any): AlertWithDetails {
  return {
    ...row,
    event_lat: row.event_lat != null ? Number(row.event_lat) : null,
    event_lng: row.event_lng != null ? Number(row.event_lng) : null,
  };
}

/** Single alert with same enrich fields as list (for WS broadcast). */
export async function getAlertDetails(alertId: string): Promise<AlertWithDetails | null> {
  const res = await pool.query(
    `SELECT a.id, a.rule_id, a.event_id, a.severity, a.status,
            a.created_at, a.acked_by, a.acked_at, a.resolved_at,
            r.name AS rule_name, r.rule_type, r.area_id AS rule_area_id,
            r.sla_ack_minutes, r.sla_resolve_minutes, r.sop_template_id,
            e.event_type, e.description, e.area_id,
            ST_Y(e.geom::geometry) AS event_lat,
            ST_X(e.geom::geometry) AS event_lng,
            ao.object_id AS area_object_id
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     LEFT JOIN object_aliases ao
       ON ao.scheme = 'area'
      AND ao.value = COALESCE(e.area_id, r.area_id)::text
     WHERE a.id = $1`,
    [alertId]
  );
  if (!res.rows[0]) return null;
  return mapAlertRow(res.rows[0]);
}

export async function createAlert(eventId: string, ruleId: string, severity: number) {
  const res = await pool.query(
    `INSERT INTO alerts (rule_id, event_id, severity, status)
     VALUES ($1, $2, $3, 'new')
     RETURNING *`,
    [ruleId, eventId, severity]
  );
  return res.rows[0];
}

export async function ackAlert(alertId: string, userId: string) {
  const res = await pool.query(
    `UPDATE alerts
     SET status = 'ack', acked_by = $2, acked_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [alertId, userId]
  );
  return res.rows[0] || null;
}

export async function resolveAlert(alertId: string) {
  const res = await pool.query(
    `UPDATE alerts
     SET status = 'resolved', resolved_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [alertId]
  );
  return res.rows[0] || null;
}
