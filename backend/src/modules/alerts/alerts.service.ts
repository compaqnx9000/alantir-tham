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
}

export async function listAlerts(status?: string): Promise<AlertWithDetails[]> {
  const params: any[] = [];
  let where = '';
  if (status) {
    where = 'WHERE a.status = $1';
    params.push(status);
  }
  const res = await pool.query(
    `SELECT a.id, a.rule_id, a.event_id, a.severity, a.status,
            a.created_at, a.acked_by, a.acked_at, a.resolved_at,
            r.name AS rule_name, r.rule_type,
            e.event_type, e.description
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     ${where}
     ORDER BY a.created_at DESC`,
    params
  );
  return res.rows;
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
