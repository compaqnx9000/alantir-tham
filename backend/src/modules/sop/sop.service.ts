import { pool } from '../../db';

export interface SopStepDef {
  id: string;
  label: string;
}

export interface SopStepProgress extends SopStepDef {
  done: boolean;
  doneAt?: string | null;
}

export interface SopTemplate {
  id: string;
  code: string;
  name: string;
  steps: SopStepDef[];
  isDefault: boolean;
}

/** Severity → resolve SLA minutes when rule has no override. */
export function defaultSlaResolveMinutes(severity: number): number {
  switch (Number(severity) || 3) {
    case 5:
      return 30;
    case 4:
      return 60;
    case 3:
      return 120;
    case 2:
      return 240;
    default:
      return 480;
  }
}

export function defaultSlaAckMinutes(severity: number): number {
  return Math.max(Math.floor(defaultSlaResolveMinutes(severity) / 3), 10);
}

export function resolveDueAt(
  severity: number,
  slaResolveMinutes: number | null | undefined,
  from: Date = new Date()
): string {
  const mins =
    slaResolveMinutes != null && Number.isFinite(Number(slaResolveMinutes))
      ? Math.max(Number(slaResolveMinutes), 5)
      : defaultSlaResolveMinutes(severity);
  return new Date(from.getTime() + mins * 60_000).toISOString();
}

function mapTemplate(row: any): SopTemplate {
  const steps = Array.isArray(row.steps) ? row.steps : [];
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    steps: steps.map((s: any, i: number) => ({
      id: String(s?.id || `s${i + 1}`),
      label: String(s?.label || s || `Step ${i + 1}`),
    })),
    isDefault: Boolean(row.is_default),
  };
}

export async function listSopTemplates(): Promise<SopTemplate[]> {
  const res = await pool.query(
    `SELECT id, code, name, steps, is_default FROM sop_templates ORDER BY is_default DESC, name`
  );
  return res.rows.map(mapTemplate);
}

export async function getSopTemplate(id: string): Promise<SopTemplate | null> {
  const res = await pool.query(
    `SELECT id, code, name, steps, is_default FROM sop_templates WHERE id = $1`,
    [id]
  );
  return res.rows[0] ? mapTemplate(res.rows[0]) : null;
}

export async function getDefaultSopTemplate(): Promise<SopTemplate | null> {
  const res = await pool.query(
    `SELECT id, code, name, steps, is_default FROM sop_templates
     WHERE is_default = true
     ORDER BY created_at ASC
     LIMIT 1`
  );
  if (res.rows[0]) return mapTemplate(res.rows[0]);
  const any = await pool.query(
    `SELECT id, code, name, steps, is_default FROM sop_templates ORDER BY created_at ASC LIMIT 1`
  );
  return any.rows[0] ? mapTemplate(any.rows[0]) : null;
}

/** Build initial checklist progress from a template (or hardcoded fallback). */
export function progressFromTemplate(tpl: SopTemplate | null): SopStepProgress[] {
  const steps =
    tpl?.steps?.length
      ? tpl.steps
      : [
          { id: 'ack', label: '确认告警 Ack' },
          { id: 'locate', label: '地球定位核验 Locate' },
          { id: 'assess', label: '评估态势与关联对象 Assess' },
          { id: 'escalate', label: '升级或遏制 Escalate / contain' },
          { id: 'resolve', label: '办结告警与任务 Resolve & close' },
        ];
  return steps.map((s) => ({ ...s, done: false, doneAt: null }));
}

export function formatSopNotes(progress: SopStepProgress[], description?: string): string {
  const lines = [
    description?.trim() || '',
    '',
    '处置清单 / DISPOSITION SOP',
    ...progress.map((s, i) => `${i + 1}. ${s.label}`),
  ].filter((x, idx, arr) => !(x === '' && arr[idx - 1] === ''));
  return lines.join('\n').slice(0, 2000);
}
