import { pool } from '../../db';
import type { Request } from 'express';
import type { UserWithRoles } from '../users/users.service';

export type AuditInput = {
  actorId?: string | null;
  actorUsername?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  investigationId?: string | null;
  summary?: string;
  detail?: Record<string, any>;
  ip?: string | null;
  userAgent?: string | null;
  success?: boolean;
};

export type AuditRow = {
  id: string;
  createdAt: string;
  actorId: string | null;
  actorUsername: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  investigationId: string | null;
  summary: string;
  detail: Record<string, any>;
  ip: string | null;
  userAgent: string | null;
  success: boolean;
};

function mapRow(r: any): AuditRow {
  return {
    id: r.id,
    createdAt: r.created_at,
    actorId: r.actor_id ?? null,
    actorUsername: r.actor_username ?? null,
    action: r.action,
    entityType: r.entity_type ?? null,
    entityId: r.entity_id ?? null,
    investigationId: r.investigation_id ?? null,
    summary: r.summary || '',
    detail: r.detail && typeof r.detail === 'object' ? r.detail : {},
    ip: r.ip ?? null,
    userAgent: r.user_agent ?? null,
    success: r.success !== false,
  };
}

/** Fire-and-forget write — never throws to callers. */
export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    if (!input.action) return;
    await pool.query(
      `INSERT INTO audit_log (
         actor_id, actor_username, action, entity_type, entity_id,
         investigation_id, summary, detail, ip, user_agent, success
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11)`,
      [
        input.actorId || null,
        input.actorUsername ? String(input.actorUsername).slice(0, 80) : null,
        String(input.action).slice(0, 80),
        input.entityType ? String(input.entityType).slice(0, 60) : null,
        input.entityId || null,
        input.investigationId || null,
        (input.summary || '').slice(0, 2000),
        JSON.stringify(input.detail || {}),
        input.ip ? String(input.ip).slice(0, 64) : null,
        input.userAgent ? String(input.userAgent).slice(0, 500) : null,
        input.success !== false,
      ]
    );
  } catch (err: any) {
    console.warn('[audit] write failed', err?.message || err);
  }
}

export function clientMeta(req: Request): { ip: string | null; userAgent: string | null } {
  const xf = req.headers['x-forwarded-for'];
  const forwarded = typeof xf === 'string' ? xf.split(',')[0]?.trim() : '';
  const ip = forwarded || req.ip || req.socket?.remoteAddress || null;
  const userAgent = req.get('user-agent') || null;
  return { ip, userAgent };
}

/** Convenience: audit with actor + IP from Express request. */
export function auditReq(
  req: Request,
  input: Omit<AuditInput, 'ip' | 'userAgent'> & {
    actorId?: string | null;
    actorUsername?: string | null;
  }
): void {
  const user = req.user as UserWithRoles | undefined;
  const meta = clientMeta(req);
  const { actorId, actorUsername, ...rest } = input;
  void writeAudit({
    ...rest,
    actorId: actorId !== undefined ? actorId : user?.id || null,
    actorUsername: actorUsername !== undefined ? actorUsername : user?.username ?? null,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}

export async function listAudit(opts: {
  limit?: number;
  action?: string;
  actorId?: string;
  investigationId?: string;
  entityType?: string;
  entityId?: string;
  success?: boolean;
}): Promise<AuditRow[]> {
  const lim = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const clauses: string[] = [];
  const params: any[] = [];
  if (opts.action) {
    params.push(opts.action);
    clauses.push(`action = $${params.length}`);
  }
  if (opts.actorId) {
    params.push(opts.actorId);
    clauses.push(`actor_id = $${params.length}`);
  }
  if (opts.investigationId) {
    params.push(opts.investigationId);
    clauses.push(`investigation_id = $${params.length}`);
  }
  if (opts.entityType) {
    params.push(opts.entityType);
    clauses.push(`entity_type = $${params.length}`);
  }
  if (opts.entityId) {
    params.push(opts.entityId);
    clauses.push(`entity_id = $${params.length}`);
  }
  if (opts.success === true || opts.success === false) {
    params.push(opts.success);
    clauses.push(`success = $${params.length}`);
  }
  params.push(lim);
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const res = await pool.query(
    `SELECT * FROM audit_log ${where} ORDER BY created_at DESC LIMIT $${params.length}`,
    params
  );
  return res.rows.map(mapRow);
}
