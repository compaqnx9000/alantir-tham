import { pool } from '../../db';
import {
  ensureAlertEvent,
  ensureAreaObject,
  upsertObjectLink,
} from '../ontology/ontology.service';
import {
  formatSopNotes,
  getDefaultSopTemplate,
  getSopTemplate,
  progressFromTemplate,
  resolveDueAt,
  type SopStepProgress,
} from '../sop/sop.service';
import { listUsers } from '../users/users.service';
import {
  priorityFromSeverity,
  type TaskPriority,
} from './sla-escalation.service';

export type TaskStatus = 'open' | 'in_progress' | 'done' | 'cancelled';

export interface TaskRow {
  id: string;
  alertId: string | null;
  objectId: string | null;
  investigationId: string | null;
  coaPlanId: string | null;
  title: string;
  status: TaskStatus;
  assignee: string | null;
  assigneeName: string | null;
  dueAt: string | null;
  notes: string;
  sopTemplateId: string | null;
  sopProgress: SopStepProgress[];
  priority: TaskPriority;
  escalatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  alertRuleName?: string | null;
  objectName?: string | null;
  objectType?: string | null;
  slaState?: 'ok' | 'soon' | 'overdue' | 'none';
}

function normalizeProgress(raw: any): SopStepProgress[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((s: any, i: number) => ({
    id: String(s?.id || `s${i + 1}`),
    label: String(s?.label || `Step ${i + 1}`),
    done: Boolean(s?.done),
    doneAt: s?.doneAt ?? s?.done_at ?? null,
  }));
}

function slaStateFor(dueAt: string | null, status: TaskStatus): TaskRow['slaState'] {
  if (!dueAt || status === 'done' || status === 'cancelled') return 'none';
  const due = new Date(dueAt).getTime();
  if (!Number.isFinite(due)) return 'none';
  const now = Date.now();
  if (now > due) return 'overdue';
  if (due - now <= 30 * 60_000) return 'soon';
  return 'ok';
}

function mapTask(row: any): TaskRow {
  const dueAt = row.due_at ?? null;
  const status = row.status as TaskStatus;
  const priority = (['low', 'normal', 'high', 'critical'].includes(row.priority)
    ? row.priority
    : 'normal') as TaskPriority;
  return {
    id: row.id,
    alertId: row.alert_id ?? null,
    objectId: row.object_id ?? null,
    investigationId: row.investigation_id ?? null,
    coaPlanId: row.coa_plan_id ?? null,
    title: row.title || '',
    status,
    assignee: row.assignee ?? null,
    assigneeName: row.assignee_name ?? null,
    dueAt,
    notes: row.notes || '',
    sopTemplateId: row.sop_template_id ?? null,
    sopProgress: normalizeProgress(row.sop_progress),
    priority,
    escalatedAt: row.escalated_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    alertRuleName: row.alert_rule_name ?? null,
    objectName: row.object_name ?? null,
    objectType: row.object_type ?? null,
    slaState: slaStateFor(dueAt, status),
  };
}

const TASK_SELECT = `
  SELECT t.*,
         r.name AS alert_rule_name,
         o.name AS object_name,
         o.type AS object_type,
         COALESCE(u.display_name, u.username) AS assignee_name
  FROM tasks t
  LEFT JOIN alerts a ON a.id = t.alert_id
  LEFT JOIN alert_rules r ON r.id = a.rule_id
  LEFT JOIN objects o ON o.id = t.object_id
  LEFT JOIN users u ON u.id = t.assignee
`;

export async function listTasks(opts: {
  alertId?: string;
  objectId?: string;
  investigationId?: string;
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
  if (opts.investigationId) {
    params.push(opts.investigationId);
    where.push(`t.investigation_id = $${params.length}`);
  }
  if (opts.status) {
    params.push(opts.status);
    where.push(`t.status = $${params.length}`);
  }

  params.push(limit);
  const res = await pool.query(
    `${TASK_SELECT}
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY t.created_at DESC
     LIMIT $${params.length}`,
    params
  );
  return res.rows.map(mapTask);
}

export async function getTask(id: string): Promise<TaskRow | null> {
  const res = await pool.query(`${TASK_SELECT} WHERE t.id = $1`, [id]);
  if (!res.rows[0]) return null;
  return mapTask(res.rows[0]);
}

export async function listAssignees(): Promise<
  Array<{ id: string; username: string; displayName: string }>
> {
  try {
    const users = await listUsers();
    return users
      .filter((u: any) => u.is_active !== false)
      .map((u: any) => ({
        id: u.id,
        username: u.username,
        displayName: u.display_name || u.username,
      }));
  } catch {
    return [];
  }
}

export async function createTask(input: {
  title: string;
  alertId?: string | null;
  objectId?: string | null;
  investigationId?: string | null;
  coaPlanId?: string | null;
  assignee?: string | null;
  dueAt?: string | null;
  notes?: string;
  status?: TaskStatus;
  sopTemplateId?: string | null;
  sopProgress?: SopStepProgress[];
  priority?: TaskPriority | null;
}): Promise<TaskRow> {
  const title = String(input.title || '').trim();
  if (!title) throw new Error('title is required');

  let tplId = input.sopTemplateId || null;
  let progress = input.sopProgress || [];
  if ((!progress || !progress.length) && tplId) {
    const tpl = await getSopTemplate(tplId);
    progress = progressFromTemplate(tpl);
  } else if (!progress.length && !tplId) {
    // optional: leave empty for ad-hoc tasks
  }

  const priority =
    input.priority && ['low', 'normal', 'high', 'critical'].includes(input.priority)
      ? input.priority
      : 'normal';

  const res = await pool.query(
    `INSERT INTO tasks (
       alert_id, object_id, investigation_id, coa_plan_id, title, status, assignee, due_at, notes,
       sop_template_id, sop_progress, priority
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12)
     RETURNING *`,
    [
      input.alertId || null,
      input.objectId || null,
      input.investigationId || null,
      input.coaPlanId || null,
      title.slice(0, 200),
      input.status || 'open',
      input.assignee || null,
      input.dueAt || null,
      input.notes || '',
      tplId,
      JSON.stringify(progress),
      priority,
    ]
  );
  return (await getTask(res.rows[0].id))!;
}

/** Create a task from an alert; applies SOP template + SLA due_at. */
export async function createTaskFromAlert(
  alertId: string,
  opts: {
    assignee?: string | null;
    notes?: string;
    objectId?: string | null;
    investigationId?: string | null;
    sopTemplateId?: string | null;
  } = {}
): Promise<TaskRow> {
  const alertRes = await pool.query(
    `SELECT a.id, a.severity, a.created_at,
            r.name AS rule_name, r.sop_template_id, r.sla_resolve_minutes,
            e.description, e.area_id, e.platform_id
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     WHERE a.id = $1`,
    [alertId]
  );
  const alert = alertRes.rows[0];
  if (!alert) throw new Error('Alert not found');

  let objectId = opts.objectId || null;
  if (!objectId && alert.area_id) {
    const areaRes = await pool.query(`SELECT id, name, type FROM areas WHERE id = $1`, [
      alert.area_id,
    ]);
    const area = areaRes.rows[0];
    if (area) {
      objectId = await ensureAreaObject({
        id: String(area.id),
        name: area.name,
        type: area.type,
      });
    }
  }

  const tplId = opts.sopTemplateId || alert.sop_template_id || null;
  let tpl = tplId ? await getSopTemplate(tplId) : null;
  if (!tpl) tpl = await getDefaultSopTemplate();
  const sopProgress = progressFromTemplate(tpl);
  const desc = String(alert.description || '').trim();
  const notes = opts.notes || formatSopNotes(sopProgress, desc);
  const dueAt = resolveDueAt(
    Number(alert.severity) || 3,
    alert.sla_resolve_minutes != null ? Number(alert.sla_resolve_minutes) : null,
    alert.created_at ? new Date(alert.created_at) : new Date()
  );

  const title = `[L${alert.severity}] ${alert.rule_name || 'Alert'}`.slice(0, 200);
  const task = await createTask({
    title,
    alertId,
    objectId,
    investigationId: opts.investigationId || null,
    assignee: opts.assignee || null,
    dueAt,
    notes,
    status: 'open',
    sopTemplateId: tpl?.id || null,
    sopProgress,
    priority: priorityFromSeverity(Number(alert.severity) || 3),
  });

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

/** Reuse open disposition task for an alert if present. */
export async function findOpenTaskForAlert(alertId: string): Promise<TaskRow | null> {
  const res = await pool.query(
    `${TASK_SELECT}
     WHERE t.alert_id = $1
       AND t.status IN ('open', 'in_progress')
     ORDER BY t.created_at DESC
     LIMIT 1`,
    [alertId]
  );
  return res.rows[0] ? mapTask(res.rows[0]) : null;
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
    investigationId?: string | null;
    sopProgress?: SopStepProgress[];
    priority?: TaskPriority;
  }
): Promise<TaskRow | null> {
  const cur = await getTask(id);
  if (!cur) return null;

  const status = patch.status ?? cur.status;
  const allowed: TaskStatus[] = ['open', 'in_progress', 'done', 'cancelled'];
  if (!allowed.includes(status)) throw new Error('Invalid status');

  const progress =
    patch.sopProgress !== undefined ? patch.sopProgress : cur.sopProgress;
  const priority =
    patch.priority && ['low', 'normal', 'high', 'critical'].includes(patch.priority)
      ? patch.priority
      : cur.priority;

  const res = await pool.query(
    `UPDATE tasks
     SET title = $2,
         status = $3,
         assignee = $4,
         due_at = $5,
         notes = $6,
         object_id = $7,
         investigation_id = $8,
         sop_progress = $9::jsonb,
         priority = $10,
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
      patch.investigationId !== undefined ? patch.investigationId : cur.investigationId,
      JSON.stringify(progress),
      priority,
    ]
  );
  if (!res.rows[0]) return null;
  const updated = await getTask(id);

  // COA closed loop: task done → write result back onto linked plan.
  if (
    updated &&
    patch.status === 'done' &&
    cur.status !== 'done' &&
    updated.coaPlanId &&
    updated.investigationId
  ) {
    try {
      const { writeCoaResult } = await import('../coa/coa.service');
      await writeCoaResult({
        investigationId: updated.investigationId,
        planId: updated.coaPlanId,
        resultNotes: `Task ${updated.id.slice(0, 8)} marked done: ${updated.title}`.slice(0, 4000),
        markExecuted: true,
      });
    } catch (err: any) {
      console.warn('[tasks] COA writeback failed', err?.message || err);
    }
  }

  return updated;
}

export async function toggleSopStep(
  taskId: string,
  stepId: string,
  done?: boolean
): Promise<TaskRow | null> {
  const cur = await getTask(taskId);
  if (!cur) return null;
  const progress = cur.sopProgress.map((s) => {
    if (s.id !== stepId) return s;
    const nextDone = done !== undefined ? done : !s.done;
    return {
      ...s,
      done: nextDone,
      doneAt: nextDone ? new Date().toISOString() : null,
    };
  });
  return updateTask(taskId, { sopProgress: progress });
}
