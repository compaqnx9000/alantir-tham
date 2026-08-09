import { pool } from '../../db';
import type { UserWithRoles } from '../users/users.service';

export type InvAccess = 'none' | 'viewer' | 'editor' | 'owner';
export type InvNeed = 'read' | 'write' | 'admin';

export function canViewAll(user: UserWithRoles | undefined | null): boolean {
  return Boolean(user?.permissions?.includes('view:all'));
}

export function hasPerm(
  user: UserWithRoles | undefined | null,
  permission: string
): boolean {
  return Boolean(user?.permissions?.includes(permission));
}

export function accessSatisfies(have: InvAccess, need: InvNeed): boolean {
  if (have === 'none') return false;
  if (need === 'read') return true;
  if (need === 'write') return have === 'editor' || have === 'owner';
  return have === 'owner';
}

/** Resolve investigation access for a user (view:all ⇒ owner). */
export async function getInvestigationAccess(
  user: UserWithRoles | undefined | null,
  investigationId: string
): Promise<InvAccess> {
  if (!user?.id || !investigationId) return 'none';
  if (canViewAll(user)) return 'owner';

  const res = await pool.query(
    `SELECT
       CASE
         WHEN i.owner_id = $2 THEN 'owner'
         WHEN m.role = 'owner' THEN 'owner'
         WHEN m.role = 'editor' THEN 'editor'
         WHEN m.role = 'viewer' THEN 'viewer'
         ELSE NULL
       END AS access
     FROM investigations i
     LEFT JOIN investigation_members m
       ON m.investigation_id = i.id AND m.user_id = $2
     WHERE i.id = $1`,
    [investigationId, user.id]
  );
  const access = res.rows[0]?.access as InvAccess | null;
  return access || 'none';
}

export async function assertInvestigationAccess(
  user: UserWithRoles | undefined | null,
  investigationId: string,
  need: InvNeed = 'read'
): Promise<InvAccess> {
  const access = await getInvestigationAccess(user, investigationId);
  if (!accessSatisfies(access, need)) {
    const err = new Error(
      need === 'read' ? 'Forbidden: cannot access investigation' : 'Forbidden: insufficient investigation role'
    );
    (err as any).status = 403;
    throw err;
  }
  return access;
}

/**
 * SQL fragment (AND ...) restricting objects o to what the user may see.
 * viewAll → no-op. Otherwise: created_by = me OR pinned in an accessible case.
 */
export function appendObjectVisibility(
  where: string[],
  params: any[],
  opts: { userId?: string | null; viewAll?: boolean }
): void {
  if (opts.viewAll || !opts.userId) return;
  params.push(opts.userId);
  const p = params.length;
  where.push(`(
    o.created_by = $${p}::uuid
    OR EXISTS (
      SELECT 1
      FROM investigation_objects io
      JOIN investigations i ON i.id = io.investigation_id
      LEFT JOIN investigation_members m
        ON m.investigation_id = i.id AND m.user_id = $${p}::uuid
      WHERE io.object_id = o.id
        AND (i.owner_id = $${p}::uuid OR m.user_id IS NOT NULL)
    )
  )`);
}

/**
 * Object visibility:
 * - view:all → everything
 * - else → created_by = me OR pinned in an investigation I can access
 * (system ingest with created_by NULL is NOT world-readable for view:own)
 */
export async function canAccessObject(
  user: UserWithRoles | undefined | null,
  objectId: string
): Promise<boolean> {
  if (!user?.id || !objectId) return false;
  if (canViewAll(user)) return true;

  const res = await pool.query(
    `SELECT
       o.created_by,
       EXISTS (
         SELECT 1
         FROM investigation_objects io
         JOIN investigations i ON i.id = io.investigation_id
         LEFT JOIN investigation_members m
           ON m.investigation_id = i.id AND m.user_id = $2
         WHERE io.object_id = o.id
           AND (i.owner_id = $2 OR m.user_id IS NOT NULL)
       ) AS in_my_case
     FROM objects o
     WHERE o.id = $1`,
    [objectId, user.id]
  );
  const row = res.rows[0];
  if (!row) return false;
  if (row.created_by != null && String(row.created_by) === String(user.id)) return true;
  return Boolean(row.in_my_case);
}
