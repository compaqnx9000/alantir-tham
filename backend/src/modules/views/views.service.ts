import { pool } from '../../db';
import { canViewAll } from '../acl/acl';
import type { UserWithRoles } from '../users/users.service';

export type ViewVisibility = 'private' | 'shared' | 'org';

export type SharedViewRow = {
  id: string;
  name: string;
  ownerId: string | null;
  ownerName: string | null;
  visibility: ViewVisibility;
  investigationId: string | null;
  state: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  myAccess: 'owner' | 'member' | 'org' | 'none';
};

function mapRow(r: any, myAccess: SharedViewRow['myAccess']): SharedViewRow {
  return {
    id: r.id,
    name: r.name || '',
    ownerId: r.owner_id ?? null,
    ownerName: r.owner_name ?? null,
    visibility: (r.visibility as ViewVisibility) || 'private',
    investigationId: r.investigation_id ?? null,
    state: r.state && typeof r.state === 'object' ? r.state : {},
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    myAccess,
  };
}

export async function listViews(user: UserWithRoles): Promise<SharedViewRow[]> {
  if (!user?.id) return [];
  const viewAll = canViewAll(user);
  const res = await pool.query(
    `SELECT v.*,
            COALESCE(u.display_name, u.username) AS owner_name,
            CASE
              WHEN v.owner_id = $1 THEN 'owner'
              WHEN m.user_id IS NOT NULL THEN 'member'
              WHEN v.visibility = 'org' THEN 'org'
              ELSE 'none'
            END AS my_access
     FROM shared_views v
     LEFT JOIN users u ON u.id = v.owner_id
     LEFT JOIN shared_view_members m
       ON m.view_id = v.id AND m.user_id = $1
     WHERE v.owner_id = $1
        OR m.user_id IS NOT NULL
        OR v.visibility = 'org'
        OR ($2::boolean AND v.visibility = 'shared')
     ORDER BY v.updated_at DESC
     LIMIT 80`,
    [user.id, viewAll]
  );
  return res.rows.map((r: any) => mapRow(r, r.my_access));
}

export async function getView(
  user: UserWithRoles,
  id: string
): Promise<SharedViewRow | null> {
  const list = await listViews(user);
  return list.find((v) => v.id === id) || null;
}

export async function createView(input: {
  name: string;
  ownerId: string;
  state: Record<string, any>;
  visibility?: ViewVisibility;
  investigationId?: string | null;
}): Promise<SharedViewRow> {
  const name = String(input.name || '').trim().slice(0, 120);
  if (!name) throw new Error('name is required');
  const visibility = input.visibility || 'private';
  if (!['private', 'shared', 'org'].includes(visibility)) {
    throw new Error('Invalid visibility');
  }
  const res = await pool.query(
    `INSERT INTO shared_views (name, owner_id, visibility, investigation_id, state)
     VALUES ($1,$2,$3,$4,$5::jsonb)
     RETURNING *`,
    [
      name,
      input.ownerId,
      visibility,
      input.investigationId || null,
      JSON.stringify(input.state || {}),
    ]
  );
  const row = res.rows[0];
  const owner = await pool.query(
    `SELECT COALESCE(display_name, username) AS owner_name FROM users WHERE id = $1`,
    [input.ownerId]
  );
  return mapRow({ ...row, owner_name: owner.rows[0]?.owner_name }, 'owner');
}

export async function updateView(
  user: UserWithRoles,
  id: string,
  input: Partial<{
    name: string;
    state: Record<string, any>;
    visibility: ViewVisibility;
    investigationId: string | null;
  }>
): Promise<SharedViewRow | null> {
  const existing = await pool.query(`SELECT * FROM shared_views WHERE id = $1`, [id]);
  if (!existing.rows[0]) return null;
  if (String(existing.rows[0].owner_id) !== String(user.id) && !canViewAll(user)) {
    const err = new Error('Forbidden: not view owner');
    (err as any).status = 403;
    throw err;
  }
  const fields: string[] = [];
  const params: any[] = [];
  if (input.name != null) {
    params.push(String(input.name).trim().slice(0, 120));
    fields.push(`name = $${params.length}`);
  }
  if (input.state != null) {
    params.push(JSON.stringify(input.state || {}));
    fields.push(`state = $${params.length}::jsonb`);
  }
  if (input.visibility != null) {
    params.push(input.visibility);
    fields.push(`visibility = $${params.length}`);
  }
  if (input.investigationId !== undefined) {
    params.push(input.investigationId);
    fields.push(`investigation_id = $${params.length}`);
  }
  if (!fields.length) return getView(user, id);
  fields.push(`updated_at = NOW()`);
  params.push(id);
  await pool.query(
    `UPDATE shared_views SET ${fields.join(', ')} WHERE id = $${params.length}`,
    params
  );
  return getView(user, id);
}

export async function deleteView(user: UserWithRoles, id: string): Promise<boolean> {
  const existing = await pool.query(`SELECT owner_id FROM shared_views WHERE id = $1`, [id]);
  if (!existing.rows[0]) return false;
  if (String(existing.rows[0].owner_id) !== String(user.id) && !canViewAll(user)) {
    const err = new Error('Forbidden: not view owner');
    (err as any).status = 403;
    throw err;
  }
  await pool.query(`DELETE FROM shared_views WHERE id = $1`, [id]);
  return true;
}

export async function shareView(
  user: UserWithRoles,
  viewId: string,
  memberUserId: string
): Promise<void> {
  const existing = await pool.query(`SELECT owner_id FROM shared_views WHERE id = $1`, [viewId]);
  if (!existing.rows[0]) throw Object.assign(new Error('Not found'), { status: 404 });
  if (String(existing.rows[0].owner_id) !== String(user.id) && !canViewAll(user)) {
    throw Object.assign(new Error('Forbidden: not view owner'), { status: 403 });
  }
  await pool.query(
    `UPDATE shared_views SET visibility = 'shared', updated_at = NOW()
     WHERE id = $1 AND visibility = 'private'`,
    [viewId]
  );
  await pool.query(
    `INSERT INTO shared_view_members (view_id, user_id) VALUES ($1,$2)
     ON CONFLICT DO NOTHING`,
    [viewId, memberUserId]
  );
}
