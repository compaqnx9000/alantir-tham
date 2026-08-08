import { pool } from '../../db';
import {
  ensureAlertEvent,
  ensureAreaObject,
  upsertObjectLink,
} from '../ontology/ontology.service';

export type TaskStatus = 'open' | 'in_progress' | 'done' | 'cancelled';

export interface TaskRow {
  id: string;
  alertId: string | null;
  objectId: string | null;
  title: string;
  status: TaskStatus;
  assignee: string | null;
  dueAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  alertRuleName?: string | null;
  objectName?: string | null;
  objectType?: string | null;
}

function mapTask(row: any): TaskRow {
  return {
    id: row.id,
    alertId: row.alert_id ?? null,
    objectId: row.object_id ?? null,
    title: row.title || '',
    status: row.status,
    assignee: row.assignee ?? null,
    dueAt: row.due_at ?? null,
    notes: row.notes || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    alertRuleName: row.alert_rule_name ?? null,
    objectName: row.object_name ?? null,
    objectType: row.object_type ?? null,
  };
}

export async function listTasks(opts: {
  alertId?: string;
  objectId?: string;
  status?: string;
  limit?: number;
}): Promise<TaskRow[]> {
  const limit = Math.min(Math.max(opts.limit || 50, 1), 200);
  const params: any[] = [];
  const where: string[] = [];

  if (opts.alertId) {
    params.push(opts.alertId);
    where.push(`t.alert_id = $${params.length}`);
  }
  if (opts.objectId) {
    params.push(opts.objectId);
    where.push(`t.object_id = $${params.length}`);
  }
  if (opts.status) {
    params.push(opts.status);
    where.push(`t.status = $${params.length}`);
  }

  params.push(limit);
  const res = await pool.query(
    `SELECT t.*,
            r.name AS alert_rule_name,
            o.name AS object_name,
            o.type AS object_type
     FROM tasks t
     LEFT JOIN alerts a ON a.id = t.alert_id
     LEFT JOIN alert_rules r ON r.id = a.rule_id
     LEFT JOIN objects o ON o.id = t.object_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY t.created_at DESC
     LIMIT $${params.length}`,
    params
  );
  return res.rows.map(mapTask);
}

export async function getTask(id: string): Promise<TaskRow | null> {
  const res = await pool.query(
    `SELECT t.*,
            r.name AS alert_rule_name,
            o.name AS object_name,
            o.type AS object_type
     FROM tasks t
     LEFT JOIN alerts a ON a.id = t.alert_id
     LEFT JOIN alert_rules r ON r.id = a.rule_id
     LEFT JOIN objects o ON o.id = t.object_id
     WHERE t.id = $1`,
    [id]
  );
  if (!res.rows[0]) return null;
  return mapTask(res.rows[0]);
}

export async function createTask(input: {
  title: string;
  alertId?: string | null;
  objectId?: string | null;
  assignee?: string | null;
  dueAt?: string | null;
  notes?: string;
  status?: TaskStatus;
}): Promise<TaskRow> {
  const title = String(input.title || '').trim();
  if (!title) throw new Error('title is required');

  const res = await pool.query(
    `INSERT INTO tasks (alert_id, object_id, title, status, assignee, due_at, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      input.alertId || null,
      input.objectId || null,
      title.slice(0, 200),
      input.status || 'open',
      input.assignee || null,
      input.dueAt || null,
      input.notes || '',
    ]
  );
  return (await getTask(res.rows[0].id))!;
}

/** Create a task from an alert; best-effort attach object via area alias later. */
export async function createTaskFromAlert(
  alertId: string,
  opts: { assignee?: string | null; notes?: string; objectId?: string | null } = {}
): Promise<TaskRow> {
  const alertRes = await pool.query(
    `SELECT a.id, a.severity, r.name AS rule_name, e.description, e.area_id, e.platform_id
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     WHERE a.id = $1`,
    [alertId]
  );
  const alert = alertRes.rows[0];
  if (!alert) throw new Error('Alert not found');

  let objectId = opts.objectId || null;
  // Attach ontology area object (create if missing).
  if (!objectId && alert.area_id) {
    const areaRes = await pool.query(
      `SELECT id, name, type FROM areas WHERE id = $1`,
      [alert.area_id]
    );
    const area = areaRes.rows[0];
    if (area) {
      objectId = await ensureAreaObject({
        id: String(area.id),
        name: area.name,
        type: area.type,
      });
    }
  }

  const title = `[L${alert.severity}] ${alert.rule_name || 'Alert'}`.slice(0, 200);
  const notes =
    opts.notes ||
    String(alert.description || '').slice(0, 2000) ||
    '';

  const task = await createTask({
    title,
    alertId,
    objectId,
    assignee: opts.assignee || null,
    notes,
    status: 'open',
  });

  // Persist alert as ontology event and link to the target object.
  try {
    const alertObjId = await ensureAlertEvent({
      id: alertId,
      title,
      description: notes,
      severity: Number(alert.severity) || undefined,
    });
    if (alertObjId && objectId) {
      await upsertObjectLink(alertObjId, objectId, 'related_alert', {
        confidence: 0.9,
        props: { source: 'tasks', alertId, taskId: task.id },
      });
    }
  } catch (err: any) {
    console.warn('[tasks] related_alert link failed', err?.message);
  }

  return task;
}

export async function updateTask(
  id: string,
  patch: {
    title?: string;
    status?: TaskStatus;
    assignee?: string | null;
    dueAt?: string | null;
    notes?: string;
    objectId?: string | null;
  }
): Promise<TaskRow | null> {
  const cur = await getTask(id);
  if (!cur) return null;

  const status = patch.status ?? cur.status;
  const allowed: TaskStatus[] = ['open', 'in_progress', 'done', 'cancelled'];
  if (!allowed.includes(status)) throw new Error('Invalid status');

  const res = await pool.query(
    `UPDATE tasks
     SET title = $2,
         status = $3,
         assignee = $4,
         due_at = $5,
         notes = $6,
         object_id = $7,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id`,
    [
      id,
      patch.title != null ? String(patch.title).slice(0, 200) : cur.title,
      status,
      patch.assignee !== undefined ? patch.assignee : cur.assignee,
      patch.dueAt !== undefined ? patch.dueAt : cur.dueAt,
      patch.notes !== undefined ? patch.notes : cur.notes,
      patch.objectId !== undefined ? patch.objectId : cur.objectId,
    ]
  );
  if (!res.rows[0]) return null;
  return getTask(id);
}
