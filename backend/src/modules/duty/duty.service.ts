import { pool } from '../../db';

export type DutyHandoffRow = {
  id: string;
  authorId: string | null;
  authorUsername: string | null;
  body: string;
  createdAt: string;
};

function mapRow(r: any): DutyHandoffRow {
  return {
    id: r.id,
    authorId: r.author_id ?? null,
    authorUsername: r.author_username ?? null,
    body: r.body || '',
    createdAt: r.created_at,
  };
}

export async function listHandoffs(limit = 30): Promise<DutyHandoffRow[]> {
  const lim = Math.min(Math.max(limit, 1), 100);
  const res = await pool.query(
    `SELECT id, author_id, author_username, body, created_at
     FROM duty_handoffs
     ORDER BY created_at DESC
     LIMIT $1`,
    [lim]
  );
  return res.rows.map(mapRow);
}

export async function createHandoff(input: {
  authorId?: string | null;
  authorUsername?: string | null;
  body: string;
}): Promise<DutyHandoffRow> {
  const body = String(input.body || '').trim().slice(0, 4000);
  if (!body) throw Object.assign(new Error('body required'), { status: 400 });
  const res = await pool.query(
    `INSERT INTO duty_handoffs (author_id, author_username, body)
     VALUES ($1, $2, $3)
     RETURNING id, author_id, author_username, body, created_at`,
    [input.authorId || null, input.authorUsername || null, body]
  );
  return mapRow(res.rows[0]);
}
