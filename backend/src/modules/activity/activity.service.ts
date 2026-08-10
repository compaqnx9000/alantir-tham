import { pool } from '../../db';

export type ActivityKind =
  | 'comment'
  | 'pin'
  | 'unpin'
  | 'share'
  | 'unshare'
  | 'map_save'
  | 'created'
  | 'from_alert'
  | 'update'
  | 'system'
  | 'sla_escalate'
  | 'coa_generate'
  | 'coa_select'
  | 'coa_assign'
  | 'coa_result';

export type ActivityRow = {
  id: string;
  investigationId: string;
  actorId: string | null;
  actorUsername: string | null;
  kind: ActivityKind;
  body: string;
  detail: Record<string, any>;
  createdAt: string;
};

function mapRow(r: any): ActivityRow {
  return {
    id: r.id,
    investigationId: r.investigation_id,
    actorId: r.actor_id ?? null,
    actorUsername: r.actor_username ?? null,
    kind: r.kind,
    body: r.body || '',
    detail: r.detail && typeof r.detail === 'object' ? r.detail : {},
    createdAt: r.created_at,
  };
}

export async function writeActivity(input: {
  investigationId: string;
  actorId?: string | null;
  actorUsername?: string | null;
  kind: ActivityKind;
  body?: string;
  detail?: Record<string, any>;
}): Promise<ActivityRow | null> {
  try {
    if (!input.investigationId || !input.kind) return null;
    const res = await pool.query(
      `INSERT INTO investigation_activity (
         investigation_id, actor_id, actor_username, kind, body, detail
       ) VALUES ($1,$2,$3,$4,$5,$6::jsonb)
       RETURNING *`,
      [
        input.investigationId,
        input.actorId || null,
        input.actorUsername ? String(input.actorUsername).slice(0, 80) : null,
        input.kind,
        (input.body || '').slice(0, 4000),
        JSON.stringify(input.detail || {}),
      ]
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  } catch (err: any) {
    console.warn('[activity] write failed', err?.message || err);
    return null;
  }
}

export async function listActivity(
  investigationId: string,
  limit = 50
): Promise<ActivityRow[]> {
  const lim = Math.min(Math.max(limit, 1), 200);
  const res = await pool.query(
    `SELECT * FROM investigation_activity
     WHERE investigation_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [investigationId, lim]
  );
  return res.rows.map(mapRow);
}
