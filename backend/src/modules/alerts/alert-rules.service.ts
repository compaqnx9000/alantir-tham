import { pool } from '../../db';

export interface AlertRule {
  id: string;
  name: string;
  rule_type: string;
  description: string;
  conditions: Record<string, any>;
  severity: number;
  area_id: string | null;
  enabled: boolean;
  created_at: string;
  sop_template_id: string | null;
  sla_ack_minutes: number | null;
  sla_resolve_minutes: number | null;
}

export interface CreateRuleInput {
  name: string;
  rule_type: string;
  description?: string;
  conditions?: Record<string, any>;
  severity?: number;
  area_id?: string;
  enabled?: boolean;
  sop_template_id?: string | null;
  sla_ack_minutes?: number | null;
  sla_resolve_minutes?: number | null;
}

export async function listRules(filters: Partial<{ rule_type: string; enabled: boolean }> = {}): Promise<AlertRule[]> {
  const conditions: string[] = [];
  const params: any[] = [];
  let idx = 1;
  if (filters.rule_type) {
    conditions.push(`rule_type = $${idx++}`);
    params.push(filters.rule_type);
  }
  if (filters.enabled !== undefined) {
    conditions.push(`enabled = $${idx++}`);
    params.push(filters.enabled);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await pool.query(
    `SELECT id, name, rule_type, description, conditions, severity, area_id, enabled, created_at,
            sop_template_id, sla_ack_minutes, sla_resolve_minutes
     FROM alert_rules
     ${where}
     ORDER BY created_at DESC`,
    params
  );
  return res.rows;
}

export async function getRule(id: string): Promise<AlertRule | null> {
  const res = await pool.query(
    `SELECT id, name, rule_type, description, conditions, severity, area_id, enabled, created_at,
            sop_template_id, sla_ack_minutes, sla_resolve_minutes
     FROM alert_rules
     WHERE id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

export async function createRule(input: CreateRuleInput): Promise<AlertRule> {
  const res = await pool.query(
    `INSERT INTO alert_rules (
       name, rule_type, description, conditions, severity, area_id, enabled,
       sop_template_id, sla_ack_minutes, sla_resolve_minutes
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id, name, rule_type, description, conditions, severity, area_id, enabled, created_at,
               sop_template_id, sla_ack_minutes, sla_resolve_minutes`,
    [
      input.name,
      input.rule_type,
      input.description || '',
      input.conditions || {},
      input.severity ?? 3,
      input.area_id || null,
      input.enabled ?? true,
      input.sop_template_id || null,
      input.sla_ack_minutes ?? null,
      input.sla_resolve_minutes ?? null,
    ]
  );
  return res.rows[0];
}

export async function updateRule(id: string, input: Partial<CreateRuleInput>): Promise<AlertRule | null> {
  const updates: string[] = [];
  const params: any[] = [];
  let idx = 1;

  if (input.name) { updates.push(`name = $${idx++}`); params.push(input.name); }
  if (input.rule_type) { updates.push(`rule_type = $${idx++}`); params.push(input.rule_type); }
  if (input.description !== undefined) { updates.push(`description = $${idx++}`); params.push(input.description); }
  if (input.conditions) { updates.push(`conditions = $${idx++}`); params.push(JSON.stringify(input.conditions)); }
  if (input.severity !== undefined) { updates.push(`severity = $${idx++}`); params.push(input.severity); }
  if (input.area_id !== undefined) { updates.push(`area_id = $${idx++}`); params.push(input.area_id); }
  if (input.enabled !== undefined) { updates.push(`enabled = $${idx++}`); params.push(input.enabled); }
  if (input.sop_template_id !== undefined) {
    updates.push(`sop_template_id = $${idx++}`);
    params.push(input.sop_template_id);
  }
  if (input.sla_ack_minutes !== undefined) {
    updates.push(`sla_ack_minutes = $${idx++}`);
    params.push(input.sla_ack_minutes);
  }
  if (input.sla_resolve_minutes !== undefined) {
    updates.push(`sla_resolve_minutes = $${idx++}`);
    params.push(input.sla_resolve_minutes);
  }

  if (updates.length === 0) return getRule(id);
  params.push(id);
  const res = await pool.query(
    `UPDATE alert_rules
     SET ${updates.join(', ')}, updated_at = NOW()
     WHERE id = $${idx}
     RETURNING id, name, rule_type, description, conditions, severity, area_id, enabled, created_at,
               sop_template_id, sla_ack_minutes, sla_resolve_minutes`,
    params
  );
  return res.rows[0] || null;
}

export async function deleteRule(id: string): Promise<void> {
  await pool.query('DELETE FROM alert_rules WHERE id = $1', [id]);
}
