import { pool } from '../../db';

function orderedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function dismissDuplicateSuggestion(
  userId: string,
  objectId: string,
  otherId: string
): Promise<boolean> {
  if (!userId || !objectId || !otherId || objectId === otherId) return false;
  const [a, b] = orderedPair(objectId, otherId);
  await pool.query(
    `INSERT INTO object_dedup_dismissals (user_id, object_a, object_b)
     VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`,
    [userId, a, b]
  );
  return true;
}

export async function listDismissedOtherIds(
  userId: string,
  objectId: string
): Promise<Set<string>> {
  if (!userId || !objectId) return new Set();
  const res = await pool.query(
    `SELECT object_a, object_b FROM object_dedup_dismissals
     WHERE user_id = $1 AND (object_a = $2 OR object_b = $2)`,
    [userId, objectId]
  );
  const out = new Set<string>();
  for (const row of res.rows) {
    const other = row.object_a === objectId ? row.object_b : row.object_a;
    if (other) out.add(String(other));
  }
  return out;
}
