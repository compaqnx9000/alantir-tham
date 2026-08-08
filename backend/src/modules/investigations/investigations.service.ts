import { pool } from '../../db';
import {
  createTaskFromAlert,
  findOpenTaskForAlert,
  updateTask,
} from '../tasks/tasks.service';
import { ackAlert } from '../alerts/alerts.service';
import { ensureAlertEvent } from '../ontology/ontology.service';

export type InvestigationStatus = 'open' | 'closed' | 'archived';

/** @deprecated Prefer sop_templates; kept for reference / fallbacks. */
export const ALERT_DISPOSITION_SOP = [
  '处置清单 / DISPOSITION SOP',
  '1. 确认告警 Ack',
  '2. 地球定位核验 Locate',
  '3. 评估态势与关联对象 Assess',
  '4. 升级或遏制 Escalate / contain',
  '5. 办结告警与任务 Resolve & close task',
].join('\n');

export interface InvestigationRow {
  id: string;
  title: string;
  status: InvestigationStatus;
  notes: string;
  mapState: Record<string, any>;
  ownerId: string | null;
  visibility: 'private' | 'shared' | 'org';
  myRole?: string | null;
  createdAt: string;
  updatedAt: string;
  objectCount?: number;
}

export interface InvestigationMemberRow {
  userId: string;
  username: string;
  displayName: string;
  role: 'viewer' | 'editor' | 'owner';
  createdAt: string;
}

export interface InvestigationObjectRow {
  investigationId: string;
  objectId: string;
  note: string;
  pinnedAt: string;
  objectName: string | null;
  objectType: string | null;
  lat: number | null;
  lng: number | null;
}

function mapInv(row: any): InvestigationRow {
  return {
    id: row.id,
    title: row.title || '',
    status: row.status,
    notes: row.notes || '',
    mapState:
      row.map_state && typeof row.map_state === 'object' && !Array.isArray(row.map_state)
        ? row.map_state
        : {},
    ownerId: row.owner_id ?? null,
    visibility: (row.visibility as InvestigationRow['visibility']) || 'private',
    myRole: row.my_role ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    objectCount: row.object_count != null ? Number(row.object_count) : undefined,
  };
}

/** List investigations visible to the user (owner / member / view:all). */
export async function listInvestigations(
  limit = 50,
  opts?: { userId?: string | null; viewAll?: boolean }
): Promise<InvestigationRow[]> {
  const lim = Math.min(Math.max(limit, 1), 100);
  if (opts?.viewAll) {
    const res = await pool.query(
      `SELECT i.*,
              (SELECT COUNT(*)::int FROM investigation_objects io WHERE io.investigation_id = i.id) AS object_count,
              CASE
                WHEN i.owner_id = $2 THEN 'owner'
                ELSE COALESCE(m.role, 'owner')
              END AS my_role
       FROM investigations i
       LEFT JOIN investigation_members m
         ON m.investigation_id = i.id AND m.user_id = $2
       ORDER BY i.updated_at DESC
       LIMIT $1`,
      [lim, opts.userId || null]
    );
    return res.rows.map(mapInv);
  }
  if (!opts?.userId) return [];
  const res = await pool.query(
    `SELECT i.*,
            (SELECT COUNT(*)::int FROM investigation_objects io WHERE io.investigation_id = i.id) AS object_count,
            CASE
              WHEN i.owner_id = $2 THEN 'owner'
              ELSE COALESCE(m.role, 'viewer')
            END AS my_role
     FROM investigations i
     LEFT JOIN investigation_members m
       ON m.investigation_id = i.id AND m.user_id = $2
     WHERE i.owner_id = $2 OR m.user_id IS NOT NULL
     ORDER BY i.updated_at DESC
     LIMIT $1`,
    [lim, opts.userId]
  );
  return res.rows.map(mapInv);
}

export async function getInvestigation(id: string): Promise<{
  investigation: InvestigationRow;
  objects: InvestigationObjectRow[];
} | null> {
  const res = await pool.query(`SELECT * FROM investigations WHERE id = $1`, [id]);
  if (!res.rows[0]) return null;
  const objs = await pool.query(
    `SELECT io.investigation_id, io.object_id, io.note, io.pinned_at,
            o.name AS object_name, o.type AS object_type,
            ST_Y(o.geom::geometry) AS lat, ST_X(o.geom::geometry) AS lng
     FROM investigation_objects io
     JOIN objects o ON o.id = io.object_id
     WHERE io.investigation_id = $1
     ORDER BY io.pinned_at DESC`,
    [id]
  );
  return {
    investigation: mapInv(res.rows[0]),
    objects: objs.rows.map((r: any) => ({
      investigationId: r.investigation_id,
      objectId: r.object_id,
      note: r.note || '',
      pinnedAt: r.pinned_at,
      objectName: r.object_name ?? null,
      objectType: r.object_type ?? null,
      lat: r.lat != null ? Number(r.lat) : null,
      lng: r.lng != null ? Number(r.lng) : null,
    })),
  };
}

export async function createInvestigation(input: {
  title: string;
  notes?: string;
  ownerId?: string | null;
  visibility?: 'private' | 'shared' | 'org';
}): Promise<InvestigationRow> {
  const title = String(input.title || '').trim();
  if (!title) throw new Error('title is required');
  const ownerId = input.ownerId || null;
  const visibility = input.visibility || 'private';
  const res = await pool.query(
    `INSERT INTO investigations (title, notes, owner_id, visibility)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [title.slice(0, 200), input.notes || '', ownerId, visibility]
  );
  const row = res.rows[0];
  if (ownerId) {
    await pool.query(
      `INSERT INTO investigation_members (investigation_id, user_id, role)
       VALUES ($1, $2, 'owner')
       ON CONFLICT (investigation_id, user_id) DO UPDATE SET role = 'owner'`,
      [row.id, ownerId]
    );
  }
  return { ...mapInv(row), myRole: ownerId ? 'owner' : null };
}

export async function updateInvestigation(
  id: string,
  input: Partial<{
    title: string;
    status: InvestigationStatus;
    notes: string;
    mapState: Record<string, any>;
    visibility: 'private' | 'shared' | 'org';
  }>
): Promise<InvestigationRow | null> {
  const fields: string[] = [];
  const params: any[] = [];
  if (input.title != null) {
    params.push(String(input.title).trim().slice(0, 200));
    fields.push(`title = $${params.length}`);
  }
  if (input.status != null) {
    params.push(input.status);
    fields.push(`status = $${params.length}`);
  }
  if (input.notes != null) {
    params.push(input.notes);
    fields.push(`notes = $${params.length}`);
  }
  if (input.mapState != null) {
    params.push(JSON.stringify(input.mapState || {}));
    fields.push(`map_state = $${params.length}::jsonb`);
  }
  if (input.visibility != null) {
    params.push(input.visibility);
    fields.push(`visibility = $${params.length}`);
  }
  if (!fields.length) return (await getInvestigation(id))?.investigation ?? null;
  fields.push(`updated_at = NOW()`);
  params.push(id);
  const res = await pool.query(
    `UPDATE investigations SET ${fields.join(', ')} WHERE id = $${params.length} RETURNING *`,
    params
  );
  if (!res.rows[0]) return null;
  return mapInv(res.rows[0]);
}

export async function pinObject(
  investigationId: string,
  objectId: string,
  note = ''
): Promise<boolean> {
  if (!investigationId || !objectId) throw new Error('investigationId and objectId required');
  await pool.query(
    `INSERT INTO investigation_objects (investigation_id, object_id, note)
     VALUES ($1, $2, $3)
     ON CONFLICT (investigation_id, object_id) DO UPDATE SET note = EXCLUDED.note`,
    [investigationId, objectId, note || '']
  );
  await pool.query(`UPDATE investigations SET updated_at = NOW() WHERE id = $1`, [
    investigationId,
  ]);
  return true;
}

export async function unpinObject(investigationId: string, objectId: string): Promise<boolean> {
  const res = await pool.query(
    `DELETE FROM investigation_objects WHERE investigation_id = $1 AND object_id = $2`,
    [investigationId, objectId]
  );
  if ((res.rowCount || 0) > 0) {
    await pool.query(`UPDATE investigations SET updated_at = NOW() WHERE id = $1`, [
      investigationId,
    ]);
  }
  return (res.rowCount || 0) > 0;
}

/** Hard-delete investigation; pinned objects cascade via FK. */
export async function deleteInvestigation(id: string): Promise<boolean> {
  const res = await pool.query(`DELETE FROM investigations WHERE id = $1`, [id]);
  return (res.rowCount || 0) > 0;
}

/** Ensure there is at least one open investigation for this user. */
export async function ensureDefaultInvestigation(ownerId?: string | null): Promise<InvestigationRow> {
  if (ownerId) {
    const existing = await pool.query(
      `SELECT i.*
       FROM investigations i
       LEFT JOIN investigation_members m
         ON m.investigation_id = i.id AND m.user_id = $1
       WHERE i.status = 'open'
         AND (i.owner_id = $1 OR m.user_id IS NOT NULL)
       ORDER BY i.updated_at DESC
       LIMIT 1`,
      [ownerId]
    );
    if (existing.rows[0]) return { ...mapInv(existing.rows[0]), myRole: 'owner' };
    return createInvestigation({ title: 'Investigation 1', ownerId });
  }
  const existing = await pool.query(
    `SELECT * FROM investigations WHERE status = 'open' ORDER BY updated_at DESC LIMIT 1`
  );
  if (existing.rows[0]) return mapInv(existing.rows[0]);
  return createInvestigation({ title: 'Investigation 1' });
}

export async function listMembers(investigationId: string): Promise<InvestigationMemberRow[]> {
  const res = await pool.query(
    `SELECT m.user_id, m.role, m.created_at,
            u.username, COALESCE(u.display_name, u.username) AS display_name
     FROM investigation_members m
     JOIN users u ON u.id = m.user_id
     WHERE m.investigation_id = $1
     ORDER BY
       CASE m.role WHEN 'owner' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END,
       u.username ASC`,
    [investigationId]
  );
  return res.rows.map((r: any) => ({
    userId: r.user_id,
    username: r.username,
    displayName: r.display_name,
    role: r.role,
    createdAt: r.created_at,
  }));
}

export async function addMember(
  investigationId: string,
  userId: string,
  role: 'viewer' | 'editor' | 'owner' = 'viewer'
): Promise<InvestigationMemberRow[]> {
  if (!userId) throw new Error('userId required');
  const user = await pool.query(`SELECT id FROM users WHERE id = $1 AND is_active = true`, [userId]);
  if (!user.rows[0]) throw new Error('User not found');
  await pool.query(
    `INSERT INTO investigation_members (investigation_id, user_id, role)
     VALUES ($1, $2, $3)
     ON CONFLICT (investigation_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
    [investigationId, userId, role]
  );
  await pool.query(
    `UPDATE investigations SET visibility = 'shared', updated_at = NOW() WHERE id = $1 AND visibility = 'private'`,
    [investigationId]
  );
  return listMembers(investigationId);
}

export async function removeMember(investigationId: string, userId: string): Promise<InvestigationMemberRow[]> {
  const inv = await pool.query(`SELECT owner_id FROM investigations WHERE id = $1`, [investigationId]);
  if (inv.rows[0]?.owner_id && String(inv.rows[0].owner_id) === String(userId)) {
    throw new Error('Cannot remove investigation owner');
  }
  await pool.query(
    `DELETE FROM investigation_members WHERE investigation_id = $1 AND user_id = $2`,
    [investigationId, userId]
  );
  return listMembers(investigationId);
}

/**
 * Closed-loop package from an alert:
 * disposition task (SOP + SLA) → case → pin area/alert evidence → optional ack.
 * Idempotent: reuses open task / linked investigation when present.
 */
export async function investigateFromAlert(
  alertId: string,
  opts: {
    assignee?: string | null;
    userId?: string | null;
    ack?: boolean;
    investigationId?: string | null;
  } = {}
): Promise<{
  investigation: InvestigationRow;
  objects: InvestigationObjectRow[];
  task: Awaited<ReturnType<typeof createTaskFromAlert>>;
  pinned: string[];
  acked: boolean;
  reused: boolean;
}> {
  const alertRes = await pool.query(
    `SELECT a.id, a.status, a.severity, r.name AS rule_name, e.description
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     WHERE a.id = $1`,
    [alertId]
  );
  const alert = alertRes.rows[0];
  if (!alert) throw new Error('Alert not found');

  const ruleName = alert.rule_name || 'Alert';
  let reused = false;

  // Prefer existing open task for this alert (closed-loop resume).
  let task = await findOpenTaskForAlert(alertId);
  if (task) {
    reused = true;
    if (opts.assignee && opts.assignee !== task.assignee) {
      task = (await updateTask(task.id, { assignee: opts.assignee })) || task;
    }
  } else {
    task = await createTaskFromAlert(alertId, {
      assignee: opts.assignee || null,
    });
  }

  let investigation: InvestigationRow | null = null;
  if (opts.investigationId) {
    const existing = await getInvestigation(opts.investigationId);
    investigation = existing?.investigation ?? null;
  }
  if (!investigation && task.investigationId) {
    const existing = await getInvestigation(task.investigationId);
    investigation = existing?.investigation ?? null;
  }
  if (!investigation) {
    investigation = await createInvestigation({
      title: `[L${alert.severity}] ${ruleName}`.slice(0, 200),
      notes: `Opened from alert ${alertId}`,
      ownerId: opts.userId || opts.assignee || null,
    });
  }

  if (task.investigationId !== investigation.id) {
    task = (await updateTask(task.id, { investigationId: investigation.id })) || task;
  }

  const pinned: string[] = [];
  const pinNoteBase = `[ALERT] ${ruleName} · L${alert.severity}`;

  if (task.objectId) {
    await pinObject(investigation.id, task.objectId, `${pinNoteBase} · area`);
    pinned.push(task.objectId);
  }

  let alertObjectId: string | null = null;
  try {
    alertObjectId = await ensureAlertEvent({
      id: alertId,
      title: task.title,
      description: String(alert.description || '').trim() || task.notes,
      severity: Number(alert.severity) || undefined,
    });
  } catch (err: any) {
    console.warn('[investigations] ensureAlertEvent failed', err?.message);
  }
  if (alertObjectId) {
    await pinObject(
      investigation.id,
      alertObjectId,
      `${pinNoteBase} · task ${task.id.slice(0, 8)}`
    );
    pinned.push(alertObjectId);
  }

  let acked = false;
  if (opts.ack !== false && alert.status === 'new') {
    try {
      const userId = opts.userId || opts.assignee || null;
      if (userId) {
        await ackAlert(alertId, userId);
        acked = true;
      } else {
        await pool.query(
          `UPDATE alerts SET status = 'ack', acked_at = NOW() WHERE id = $1 AND status = 'new'`,
          [alertId]
        );
        acked = true;
      }
    } catch (err: any) {
      console.warn('[investigations] ack from investigate failed', err?.message);
    }
  }

  const detail = await getInvestigation(investigation.id);
  if (!detail) throw new Error('Investigation missing after create');

  return {
    investigation: detail.investigation,
    objects: detail.objects,
    task,
    pinned,
    acked,
    reused,
  };
}
