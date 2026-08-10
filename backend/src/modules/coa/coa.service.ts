import { pool } from '../../db';
import { listSopTemplates, type SopStepProgress } from '../sop/sop.service';
import { createTask, listTasks, type TaskRow } from '../tasks/tasks.service';
import { writeActivity, listActivity } from '../activity/activity.service';
import { writeAudit } from '../audit/audit.service';
import { analyze } from '../ai/ai.service';
import { getInvestigation } from '../investigations/investigations.service';

export type CoaStatus = 'draft' | 'candidate' | 'selected' | 'rejected' | 'executed';
export type CoaSource = 'ai' | 'template' | 'manual';

export type CoaScore = {
  risk: number;
  cost: number;
  time: number;
  feasibility: number;
  rationale?: string;
};

export type CoaStep = { id: string; label: string };

export type CoaPlanRow = {
  id: string;
  investigationId: string;
  alertId: string | null;
  title: string;
  summary: string;
  status: CoaStatus;
  score: CoaScore;
  steps: CoaStep[];
  source: CoaSource;
  sopTemplateId: string | null;
  resultNotes: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

function clampScore(n: any, fallback: number): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.max(1, Math.min(5, Math.round(v)));
}

function mapPlan(row: any): CoaPlanRow {
  const scoreRaw = row.score && typeof row.score === 'object' ? row.score : {};
  const stepsRaw = Array.isArray(row.steps) ? row.steps : [];
  return {
    id: row.id,
    investigationId: row.investigation_id,
    alertId: row.alert_id ?? null,
    title: row.title || '',
    summary: row.summary || '',
    status: row.status,
    score: {
      risk: clampScore(scoreRaw.risk, 3),
      cost: clampScore(scoreRaw.cost, 3),
      time: clampScore(scoreRaw.time, 3),
      feasibility: clampScore(scoreRaw.feasibility, 3),
      ...(scoreRaw.rationale ? { rationale: String(scoreRaw.rationale).slice(0, 300) } : {}),
    },
    steps: stepsRaw.map((s: any, i: number) => ({
      id: String(s?.id || `s${i + 1}`),
      label: String(s?.label || `Step ${i + 1}`),
    })),
    source: row.source || 'template',
    sopTemplateId: row.sop_template_id ?? null,
    resultNotes: row.result_notes || '',
    createdBy: row.created_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function scoreForTemplate(code: string): CoaScore {
  switch (code) {
    case 'geo_intrusion':
      return { risk: 4, cost: 3, time: 3, feasibility: 4 };
    case 'vessel_anomaly':
      return { risk: 3, cost: 2, time: 3, feasibility: 4 };
    case 'sat_pass':
      return { risk: 2, cost: 4, time: 4, feasibility: 3 };
    case 'alert_disposition':
    default:
      return { risk: 2, cost: 1, time: 2, feasibility: 5 };
  }
}

function summaryFor(code: string, title: string): string {
  switch (code) {
    case 'geo_intrusion':
      return `${title}：优先定位与核验闯入目标，通报协同后驱离或持续监控，适合地理围栏类告警。`;
    case 'vessel_anomaly':
      return `${title}：核对 AIS/身份并回放航迹，关联周边设施后再升级值守，适合船舶异常。`;
    case 'sat_pass':
      return `${title}：按过境窗口规划采集与判读，偏侦察任务节奏，时效要求更高。`;
    default:
      return `${title}：标准告警处置流程（确认→定位→研判→办结），成本低、可快速落地。`;
  }
}

export async function listCoaPlans(investigationId: string): Promise<CoaPlanRow[]> {
  const res = await pool.query(
    `SELECT * FROM coa_plans
     WHERE investigation_id = $1
     ORDER BY
       CASE status
         WHEN 'selected' THEN 0
         WHEN 'executed' THEN 1
         WHEN 'candidate' THEN 2
         WHEN 'draft' THEN 3
         ELSE 4
       END,
       created_at DESC`,
    [investigationId]
  );
  return res.rows.map(mapPlan);
}

export async function getCoaPlan(id: string): Promise<CoaPlanRow | null> {
  const res = await pool.query(`SELECT * FROM coa_plans WHERE id = $1`, [id]);
  if (!res.rows[0]) return null;
  return mapPlan(res.rows[0]);
}

function parseAiCoaPlans(raw: string, count: number): Array<{
  title: string;
  summary: string;
  score: CoaScore;
  steps: CoaStep[];
}> {
  const text = String(raw || '').trim();
  if (!text) return [];
  let jsonText = text;
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) jsonText = fence[1].trim();
  const start = jsonText.indexOf('[');
  const end = jsonText.lastIndexOf(']');
  if (start >= 0 && end > start) jsonText = jsonText.slice(start, end + 1);
  let arr: any[];
  try {
    arr = JSON.parse(jsonText);
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, count).map((p: any, i: number) => {
    const stepsRaw = Array.isArray(p?.steps) ? p.steps : [];
    const scoreRaw = p?.score && typeof p.score === 'object' ? p.score : {};
    return {
      title: String(p?.title || `AI COA ${i + 1}`).slice(0, 200),
      summary: String(p?.summary || '').slice(0, 1000),
      score: {
        risk: clampScore(scoreRaw.risk, 3),
        cost: clampScore(scoreRaw.cost, 3),
        time: clampScore(scoreRaw.time, 3),
        feasibility: clampScore(scoreRaw.feasibility, 3),
        rationale: scoreRaw.rationale ? String(scoreRaw.rationale).slice(0, 300) : undefined,
      },
      steps: stepsRaw.slice(0, 8).map((s: any, j: number) => ({
        id: String(s?.id || `s${j + 1}`),
        label: String(s?.label || `Step ${j + 1}`).slice(0, 200),
      })),
    };
  }).filter((p) => p.title && p.steps.length);
}

async function buildCoaContext(investigationId: string, alertId: string | null) {
  const detail = await getInvestigation(investigationId);
  const tasks = await listTasks({ investigationId, limit: 20 });
  const activity = await listActivity(investigationId, 30);
  let alert: any = null;
  if (alertId) {
    const a = await pool.query(
      `SELECT a.id, a.severity, a.status, a.created_at, r.name AS rule_name, e.description
       FROM alerts a
       LEFT JOIN alert_rules r ON r.id = a.rule_id
       LEFT JOIN events e ON e.id = a.event_id
       WHERE a.id = $1`,
      [alertId]
    );
    alert = a.rows[0] || null;
  }
  return {
    case: detail?.investigation
      ? {
          id: detail.investigation.id,
          title: detail.investigation.title,
          notes: detail.investigation.notes,
          status: detail.investigation.status,
        }
      : { id: investigationId },
    pins: (detail?.objects || []).slice(0, 20).map((o) => ({
      objectId: o.objectId,
      name: o.objectName,
      type: o.objectType,
      note: o.note,
      lat: o.lat,
      lng: o.lng,
    })),
    tasks: tasks.slice(0, 15).map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
    })),
    activity: (activity || []).slice(0, 20).map((a) => ({
      kind: a.kind,
      body: a.body,
      createdAt: a.createdAt,
    })),
    alert: alert
      ? {
          id: alert.id,
          severity: alert.severity,
          ruleName: alert.rule_name,
          description: alert.description,
          status: alert.status,
        }
      : null,
  };
}

async function insertPlan(row: {
  investigationId: string;
  alertId: string | null;
  title: string;
  summary: string;
  score: CoaScore;
  steps: CoaStep[];
  source: CoaSource;
  sopTemplateId: string | null;
  createdBy: string | null;
}): Promise<CoaPlanRow> {
  const res = await pool.query(
    `INSERT INTO coa_plans (
       investigation_id, alert_id, title, summary, status, score, steps,
       source, sop_template_id, created_by
     ) VALUES ($1,$2,$3,$4,'candidate',$5::jsonb,$6::jsonb,$7,$8,$9)
     RETURNING *`,
    [
      row.investigationId,
      row.alertId,
      row.title.slice(0, 200),
      row.summary,
      JSON.stringify(row.score),
      JSON.stringify(row.steps),
      row.source,
      row.sopTemplateId,
      row.createdBy,
    ]
  );
  return mapPlan(res.rows[0]);
}

export async function generateCoaPlans(input: {
  investigationId: string;
  alertId?: string | null;
  createdBy?: string | null;
  actorUsername?: string | null;
  count?: number;
  useAi?: boolean;
  authToken?: string | null;
}): Promise<CoaPlanRow[]> {
  const investigationId = String(input.investigationId || '').trim();
  if (!investigationId) throw Object.assign(new Error('investigationId required'), { status: 400 });

  const inv = await pool.query(`SELECT id, title FROM investigations WHERE id = $1`, [investigationId]);
  if (!inv.rows[0]) throw Object.assign(new Error('investigation not found'), { status: 404 });

  let alertId = input.alertId || null;
  if (alertId) {
    const a = await pool.query(`SELECT id FROM alerts WHERE id = $1`, [alertId]);
    if (!a.rows[0]) alertId = null;
  }

  const count = Math.min(Math.max(input.count || 3, 1), 4);
  const created: CoaPlanRow[] = [];
  let sourceUsed: CoaSource = 'template';

  if (input.useAi !== false && input.authToken) {
    try {
      const context = await buildCoaContext(investigationId, alertId);
      const ai = await analyze('coa', input.authToken, '', context);
      const parsed = parseAiCoaPlans(String(ai?.result || ''), count);
      for (const p of parsed) {
        const summary =
          p.score.rationale && !p.summary.includes(p.score.rationale)
            ? `${p.summary}（${p.score.rationale}）`.slice(0, 1000)
            : p.summary;
        created.push(
          await insertPlan({
            investigationId,
            alertId,
            title: p.title.startsWith('COA') ? p.title : `COA · ${p.title}`,
            summary,
            score: p.score,
            steps: p.steps,
            source: 'ai',
            sopTemplateId: null,
            createdBy: input.createdBy || null,
          })
        );
      }
      if (created.length) sourceUsed = 'ai';
    } catch (err: any) {
      console.warn('[coa] AI generate failed, falling back to templates', err?.message || err);
    }
  }

  if (!created.length) {
    const templates = await listSopTemplates();
    const preferred = ['alert_disposition', 'geo_intrusion', 'vessel_anomaly', 'sat_pass'];
    const ordered = [
      ...preferred.map((code) => templates.find((t) => t.code === code)).filter(Boolean),
      ...templates.filter((t) => !preferred.includes(t.code)),
    ] as typeof templates;
    const picked = ordered.slice(0, count);
    if (!picked.length) {
      throw Object.assign(new Error('no SOP templates available to seed COAs'), { status: 400 });
    }
    for (const tpl of picked) {
      const steps = (tpl.steps || []).map((s) => ({ id: s.id, label: s.label }));
      created.push(
        await insertPlan({
          investigationId,
          alertId,
          title: `COA · ${tpl.name}`,
          summary: summaryFor(tpl.code, tpl.name),
          score: scoreForTemplate(tpl.code),
          steps,
          source: 'template',
          sopTemplateId: tpl.id,
          createdBy: input.createdBy || null,
        })
      );
    }
  }

  void writeActivity({
    investigationId,
    actorId: input.createdBy,
    actorUsername: input.actorUsername,
    kind: 'coa_generate',
    body: `Generated ${created.length} COA candidate(s) via ${sourceUsed}`,
    detail: { planIds: created.map((p) => p.id), alertId, source: sourceUsed },
  });

  return created;
}

export async function selectCoaPlan(input: {
  investigationId: string;
  planId: string;
  actorId?: string | null;
  actorUsername?: string | null;
}): Promise<CoaPlanRow> {
  const plan = await getCoaPlan(input.planId);
  if (!plan || plan.investigationId !== input.investigationId) {
    throw Object.assign(new Error('COA plan not found'), { status: 404 });
  }

  await pool.query('BEGIN');
  try {
    await pool.query(
      `UPDATE coa_plans
       SET status = 'rejected', updated_at = NOW()
       WHERE investigation_id = $1
         AND id <> $2
         AND status IN ('draft', 'candidate', 'selected')`,
      [input.investigationId, input.planId]
    );
    const res = await pool.query(
      `UPDATE coa_plans
       SET status = 'selected', updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [input.planId]
    );
    await pool.query('COMMIT');
    const selected = mapPlan(res.rows[0]);
    void writeActivity({
      investigationId: input.investigationId,
      actorId: input.actorId,
      actorUsername: input.actorUsername,
      kind: 'coa_select',
      body: `Selected COA "${selected.title}"`,
      detail: { planId: selected.id },
    });
    void writeAudit({
      action: 'coa.select',
      entityType: 'coa_plan',
      entityId: selected.id,
      investigationId: input.investigationId,
      actorId: input.actorId,
      actorUsername: input.actorUsername,
      summary: `Selected COA "${selected.title}"`,
    });
    return selected;
  } catch (e) {
    await pool.query('ROLLBACK');
    throw e;
  }
}

export async function assignCoaPlan(input: {
  investigationId: string;
  planId: string;
  assignee?: string | null;
  actorId?: string | null;
  actorUsername?: string | null;
}): Promise<{ plan: CoaPlanRow; tasks: TaskRow[] }> {
  const plan = await getCoaPlan(input.planId);
  if (!plan || plan.investigationId !== input.investigationId) {
    throw Object.assign(new Error('COA plan not found'), { status: 404 });
  }

  // Prefer selected; allow assigning a candidate by auto-selecting it.
  let active = plan;
  if (plan.status !== 'selected' && plan.status !== 'executed') {
    active = await selectCoaPlan({
      investigationId: input.investigationId,
      planId: input.planId,
      actorId: input.actorId,
      actorUsername: input.actorUsername,
    });
  }

  const existing = await listTasks({
    investigationId: input.investigationId,
    limit: 100,
  });
  const already = existing.filter((t) => t.coaPlanId === active.id);
  if (already.length) {
    return { plan: active, tasks: already };
  }

  const progress: SopStepProgress[] = active.steps.map((s) => ({
    id: s.id,
    label: s.label,
    done: false,
    doneAt: null,
  }));

  const task = await createTask({
    title: `Execute: ${active.title}`.slice(0, 200),
    alertId: active.alertId,
    investigationId: input.investigationId,
    assignee: input.assignee || null,
    notes: `COA ${active.id}\n${active.summary}`.slice(0, 2000),
    sopTemplateId: active.sopTemplateId,
    sopProgress: progress,
    priority: active.score.risk >= 4 ? 'high' : 'normal',
    coaPlanId: active.id,
  });

  const refreshed = (await listTasks({ investigationId: input.investigationId, limit: 100 })).filter(
    (t) => t.id === task.id || t.coaPlanId === active.id
  );

  void writeActivity({
    investigationId: input.investigationId,
    actorId: input.actorId,
    actorUsername: input.actorUsername,
    kind: 'coa_assign',
    body: `Assigned tasks for COA "${active.title}"`,
    detail: { planId: active.id, taskIds: refreshed.map((t) => t.id) },
  });

  return { plan: active, tasks: refreshed.length ? refreshed : [task] };
}

export async function writeCoaResult(input: {
  investigationId: string;
  planId: string;
  resultNotes: string;
  markExecuted?: boolean;
  actorId?: string | null;
  actorUsername?: string | null;
}): Promise<CoaPlanRow> {
  const plan = await getCoaPlan(input.planId);
  if (!plan || plan.investigationId !== input.investigationId) {
    throw Object.assign(new Error('COA plan not found'), { status: 404 });
  }
  const notes = String(input.resultNotes || '').trim().slice(0, 4000);
  const status = input.markExecuted === false ? plan.status : 'executed';
  const res = await pool.query(
    `UPDATE coa_plans
     SET result_notes = $2,
         status = $3,
         updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [input.planId, notes, status]
  );
  const updated = mapPlan(res.rows[0]);
  void writeActivity({
    investigationId: input.investigationId,
    actorId: input.actorId,
    actorUsername: input.actorUsername,
    kind: 'coa_result',
    body: notes ? `COA result: ${notes.slice(0, 200)}` : `COA marked ${updated.status}`,
    detail: { planId: updated.id, status: updated.status },
  });
  return updated;
}
