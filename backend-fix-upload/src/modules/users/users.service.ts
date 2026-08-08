import { pool } from '../../db';

export interface User {
  id: string;
  username: string;
  email: string | null;
  displayName: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
  passwordHash?: string;
}

export interface UserWithRoles extends User {
  roles: string[];
  permissions: string[];
}

export async function findUserByUsername(username: string): Promise<UserWithRoles | null> {
  const userRes = await pool.query(
    `SELECT id, username, email, display_name, is_active, created_at, updated_at, last_login_at, password_hash
     FROM users WHERE username = $1`,
    [username]
  );
  if (userRes.rows.length === 0) return null;
  const row = userRes.rows[0];

  const rolesRes = await pool.query(
    `SELECT r.name, r.permissions
     FROM roles r
     JOIN user_roles ur ON ur.role_id = r.id
     WHERE ur.user_id = $1`,
    [row.id]
  );

  const roles: string[] = rolesRes.rows.map((r: { name: string }) => r.name);
  const permissions: string[] = Array.from(
    new Set(
      rolesRes.rows.flatMap((r: { permissions: unknown }) =>
        Array.isArray(r.permissions) ? (r.permissions as string[]) : []
      )
    )
  );

  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastLoginAt: row.last_login_at,
    roles,
    permissions,
    passwordHash: row.password_hash,
  };
}

export async function createUser(input: {
  username: string;
  email?: string;
  passwordHash: string;
  displayName?: string;
  roleNames?: string[];
}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const userRes = await client.query(
      `INSERT INTO users (username, email, password_hash, display_name)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, email, display_name, is_active`,
      [input.username, input.email || null, input.passwordHash, input.displayName || null]
    );
    const user = userRes.rows[0];

    if (input.roleNames && input.roleNames.length > 0) {
      const roleRes = await client.query('SELECT id, name FROM roles WHERE name = ANY($1)', [input.roleNames]);
      for (const role of roleRes.rows) {
        await client.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)', [user.id, role.id]);
      }
    }

    await client.query('COMMIT');
    return user;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function listUsers() {
  const res = await pool.query(
    `SELECT u.id, u.username, u.email, u.display_name, u.is_active, u.created_at,
            COALESCE(jsonb_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '[]') AS roles
     FROM users u
     LEFT JOIN user_roles ur ON ur.user_id = u.id
     LEFT JOIN roles r ON r.id = ur.role_id
     GROUP BY u.id
     ORDER BY u.created_at DESC`
  );
  return res.rows;
}
