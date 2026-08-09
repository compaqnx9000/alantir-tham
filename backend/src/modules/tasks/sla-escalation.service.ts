import { pool } from '../../db';
import { writeAudit } from '../audit/audit.service';
import { writeActivity } from '../activity/activity.service';

export type TaskPriority = 'low' | 'normal' | 'high' | 'critical';

const PRIORITY_RANK: TaskPriority[] = ['low', 'normal', 'high', 'critical'];

export function bumpPriority(current: string | null | undefined): TaskPriority {
  const cur = (PRIORITY_RANK.includes(current as TaskPriority)
    ? current
    : 'normal') as TaskPriority;
  const idx = PRIORITY_RANK.indexOf(cur);
  return PRIORITY_RANK[Math.min(idx + 1, PRIORITY_RANK.length - 1)];
}

export function priorityFromSeverity(severity: number): TaskPriority {
  switch (Number(severity) || 3) {
    case 5:
      return 'critical';
    case 4:
      return 'high';
    case 2:
    case 1:
      return 'low';
    default:
      return 'normal';
  }
}

/**
 * Escalate open/in_progress tasks past due_at that have not been escalated yet.
 * Bumps priority one step, stamps escalated_at, writes audit (+ case activity).
 */
export async function runSlaEscalationTick(limit = 40): Promise<number> {
  const cap = Math.min(Math.max(limit, 1), 100);
  const res = await pool.query(
    `SELECT id, title, priority, investigation_id, due_at, status, assignee
     FROM tasks
     WHERE status IN ('open', 'in_progress')
       AND due_at IS NOT NULL
       AND due_at < NOW()
       AND escalated_at IS NULL
     ORDER BY due_at ASC
     LIMIT $1`,
    [cap]
  );

  let n = 0;
  for (const row of res.rows) {
    const nextPriority = bumpPriority(row.priority);
    const upd = await pool.query(
      `UPDATE tasks
       SET priority = $2,
           escalated_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
         AND escalated_at IS NULL
       RETURNING id, escalated_at`,
      [row.id, nextPriority]
    );
    if (!upd.rows[0]) continue;
    n += 1;

    const summary = `SLA 升级: ${row.title} → ${nextPriority}`;
    void writeAudit({
      actorUsername: 'system',
      action: 'task.sla_escalate',
      entityType: 'task',
      entityId: row.id,
      investigationId: row.investigation_id || null,
      summary,
      detail: {
        fromPriority: row.priority || 'normal',
        toPriority: nextPriority,
        dueAt: row.due_at,
        status: row.status,
      },
    });

    if (row.investigation_id) {
      void writeActivity({
        investigationId: row.investigation_id,
        actorUsername: 'system',
        kind: 'sla_escalate',
        body: summary,
        detail: {
          taskId: row.id,
          toPriority: nextPriority,
          dueAt: row.due_at,
        },
      });
    }
  }
  return n;
}

let timer: ReturnType<typeof setInterval> | null = null;

export function startSlaEscalationLoop(intervalMs = 60_000) {
  if (timer) return;
  const tick = () => {
    void runSlaEscalationTick().then((n) => {
      if (n > 0) console.log(`[sla] escalated ${n} task(s)`);
    });
  };
  // First pass shortly after boot, then periodic.
  setTimeout(tick, 8_000);
  timer = setInterval(tick, intervalMs);
}
