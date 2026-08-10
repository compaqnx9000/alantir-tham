import { pool } from '../../db';
import { broadcast } from '../websocket/websocket.service';
import { dispatchWatchNotify } from './watch-notify.service';

export type WatchTargetType = 'object' | 'area' | 'alert_rule';

export interface WatchItem {
  id: string;
  userId: string;
  targetType: WatchTargetType;
  targetId: string;
  note: string;
  notifyEnabled: boolean;
  notifyWebhook: string;
  notifyEmail: string;
  lastHitAt: string | null;
  createdAt: string;
  /** Enriched label when available. */
  targetName?: string | null;
  targetObjectType?: string | null;
}

export interface WatchHit {
  id: string;
  watchItemId: string;
  userId: string;
  alertId: string | null;
  kind: string;
  summary: string;
  detail: Record<string, any>;
  createdAt: string;
  readAt: string | null;
  targetType?: WatchTargetType;
  targetId?: string;
  targetName?: string | null;
}

function mapItem(r: any): WatchItem {
  return {
    id: r.id,
    userId: r.user_id,
    targetType: r.target_type,
    targetId: r.target_id,
    note: r.note || '',
    notifyEnabled: r.notify_enabled !== false,
    notifyWebhook: r.notify_webhook || '',
    notifyEmail: r.notify_email || '',
    lastHitAt: r.last_hit_at ?? null,
    createdAt: r.created_at,
    targetName: r.target_name ?? null,
    targetObjectType: r.target_object_type ?? null,
  };
}

function mapHit(r: any): WatchHit {
  return {
    id: r.id,
    watchItemId: r.watch_item_id,
    userId: r.user_id,
    alertId: r.alert_id ?? null,
    kind: r.kind || 'alert',
    summary: r.summary || '',
    detail: r.detail && typeof r.detail === 'object' ? r.detail : {},
    createdAt: r.created_at,
    readAt: r.read_at ?? null,
    targetType: r.target_type,
    targetId: r.target_id,
    targetName: r.target_name ?? null,
  };
}

export async function listWatchItems(userId: string): Promise<WatchItem[]> {
  const res = await pool.query(
    `SELECT w.*,
            CASE w.target_type
              WHEN 'object' THEN o.name
              WHEN 'area' THEN a.name
              WHEN 'alert_rule' THEN ar.name
              ELSE NULL
            END AS target_name,
            CASE WHEN w.target_type = 'object' THEN o.type ELSE NULL END AS target_object_type
     FROM watch_items w
     LEFT JOIN objects o ON w.target_type = 'object' AND o.id = w.target_id
     LEFT JOIN areas a ON w.target_type = 'area' AND a.id = w.target_id
     LEFT JOIN alert_rules ar ON w.target_type = 'alert_rule' AND ar.id = w.target_id
     WHERE w.user_id = $1
     ORDER BY w.last_hit_at DESC NULLS LAST, w.created_at DESC
     LIMIT 200`,
    [userId]
  );
  return res.rows.map(mapItem);
}

export async function isWatching(
  userId: string,
  targetType: WatchTargetType,
  targetId: string
): Promise<boolean> {
  const res = await pool.query(
    `SELECT 1 FROM watch_items
     WHERE user_id = $1 AND target_type = $2 AND target_id = $3
     LIMIT 1`,
    [userId, targetType, targetId]
  );
  return Boolean(res.rows[0]);
}

export async function addWatchItem(input: {
  userId: string;
  targetType: WatchTargetType;
  targetId: string;
  note?: string;
}): Promise<WatchItem> {
  const type = input.targetType;
  if (!['object', 'area', 'alert_rule'].includes(type)) {
    throw Object.assign(new Error('invalid targetType'), { status: 400 });
  }
  const targetId = String(input.targetId || '').trim();
  if (!targetId) throw Object.assign(new Error('targetId required'), { status: 400 });

  if (type === 'object') {
    const exists = await pool.query(`SELECT 1 FROM objects WHERE id = $1 LIMIT 1`, [targetId]);
    if (!exists.rows[0]) throw Object.assign(new Error('object not found'), { status: 404 });
  } else if (type === 'area') {
    const exists = await pool.query(`SELECT 1 FROM areas WHERE id = $1 LIMIT 1`, [targetId]);
    if (!exists.rows[0]) throw Object.assign(new Error('area not found'), { status: 404 });
  } else if (type === 'alert_rule') {
    const exists = await pool.query(`SELECT 1 FROM alert_rules WHERE id = $1 LIMIT 1`, [targetId]);
    if (!exists.rows[0]) throw Object.assign(new Error('alert rule not found'), { status: 404 });
  }

  const res = await pool.query(
    `INSERT INTO watch_items (user_id, target_type, target_id, note)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, target_type, target_id) DO UPDATE SET
       note = CASE
         WHEN EXCLUDED.note <> '' THEN EXCLUDED.note
         ELSE watch_items.note
       END
     RETURNING *`,
    [input.userId, type, targetId, (input.note || '').slice(0, 500)]
  );
  const row = res.rows[0];
  const list = await listWatchItems(input.userId);
  return list.find((i) => i.id === row.id) || mapItem(row);
}

export async function patchWatchItem(
  userId: string,
  id: string,
  patch: {
    note?: string;
    notifyEnabled?: boolean;
    notifyWebhook?: string;
    notifyEmail?: string;
  }
): Promise<WatchItem | null> {
  const cur = await pool.query(
    `SELECT * FROM watch_items WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  if (!cur.rows[0]) return null;
  const note =
    patch.note != null ? String(patch.note).slice(0, 500) : cur.rows[0].note;
  const notify =
    patch.notifyEnabled != null ? Boolean(patch.notifyEnabled) : cur.rows[0].notify_enabled !== false;
  let webhook =
    patch.notifyWebhook != null
      ? String(patch.notifyWebhook).trim().slice(0, 500)
      : cur.rows[0].notify_webhook || '';
  if (webhook && !/^https?:\/\//i.test(webhook)) webhook = '';
  const email =
    patch.notifyEmail != null
      ? String(patch.notifyEmail).trim().slice(0, 200)
      : cur.rows[0].notify_email || '';
  try {
    await pool.query(
      `UPDATE watch_items
       SET note = $2, notify_enabled = $3, notify_webhook = $4, notify_email = $5
       WHERE id = $1 AND user_id = $6`,
      [id, note, notify, webhook, email, userId]
    );
  } catch {
    // Columns may be missing before migration 024.
    await pool.query(
      `UPDATE watch_items SET note = $2, notify_enabled = $3 WHERE id = $1 AND user_id = $4`,
      [id, note, notify, userId]
    );
  }
  const list = await listWatchItems(userId);
  return list.find((i) => i.id === id) || null;
}

export async function removeWatchItem(userId: string, id: string): Promise<boolean> {
  const res = await pool.query(
    `DELETE FROM watch_items WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId]
  );
  return Boolean(res.rows[0]);
}

export async function removeWatchByTarget(
  userId: string,
  targetType: WatchTargetType,
  targetId: string
): Promise<boolean> {
  const res = await pool.query(
    `DELETE FROM watch_items
     WHERE user_id = $1 AND target_type = $2 AND target_id = $3
     RETURNING id`,
    [userId, targetType, targetId]
  );
  return Boolean(res.rows[0]);
}

export async function listWatchHits(
  userId: string,
  opts: { limit?: number; watchItemId?: string | null } = {}
): Promise<WatchHit[]> {
  const lim = Math.min(Math.max(opts.limit || 50, 1), 200);
  const params: any[] = [userId];
  let where = 'h.user_id = $1';
  if (opts.watchItemId) {
    params.push(opts.watchItemId);
    where += ` AND h.watch_item_id = $${params.length}`;
  }
  params.push(lim);
  const res = await pool.query(
    `SELECT h.*,
            w.target_type,
            w.target_id,
            CASE w.target_type
              WHEN 'object' THEN o.name
              WHEN 'area' THEN a.name
              WHEN 'alert_rule' THEN ar.name
              ELSE NULL
            END AS target_name
     FROM watch_hits h
     JOIN watch_items w ON w.id = h.watch_item_id
     LEFT JOIN objects o ON w.target_type = 'object' AND o.id = w.target_id
     LEFT JOIN areas a ON w.target_type = 'area' AND a.id = w.target_id
     LEFT JOIN alert_rules ar ON w.target_type = 'alert_rule' AND ar.id = w.target_id
     WHERE ${where}
     ORDER BY h.created_at DESC
     LIMIT $${params.length}`,
    params
  );
  return res.rows.map(mapHit);
}

export async function markHitsRead(
  userId: string,
  opts: { hitIds?: string[]; all?: boolean; watchItemId?: string | null } = {}
): Promise<number> {
  if (opts.all) {
    const params: any[] = [userId];
    let where = 'user_id = $1 AND read_at IS NULL';
    if (opts.watchItemId) {
      params.push(opts.watchItemId);
      where += ` AND watch_item_id = $${params.length}`;
    }
    const res = await pool.query(
      `UPDATE watch_hits SET read_at = NOW() WHERE ${where}`,
      params
    );
    return res.rowCount || 0;
  }
  const ids = (opts.hitIds || []).filter(Boolean);
  if (!ids.length) return 0;
  const res = await pool.query(
    `UPDATE watch_hits
     SET read_at = NOW()
     WHERE user_id = $1 AND id = ANY($2::uuid[]) AND read_at IS NULL`,
    [userId, ids]
  );
  return res.rowCount || 0;
}

/**
 * Match fired alert subjects against watch_items and insert hits.
 * Broadcasts `watchlist:hit` per created row (client filters by userId).
 */
export async function recordWatchlistHitsFromAlert(input: {
  alertId?: string | null;
  ruleId?: string | null;
  areaId?: string | null;
  objectIds?: Array<string | null | undefined>;
  summary: string;
  detail?: Record<string, any>;
}): Promise<WatchHit[]> {
  const objectIds = [...new Set((input.objectIds || []).filter(Boolean).map(String))];
  const pairs: Array<{ targetType: WatchTargetType; targetId: string }> = [];
  for (const oid of objectIds) pairs.push({ targetType: 'object', targetId: oid });
  if (input.areaId) pairs.push({ targetType: 'area', targetId: String(input.areaId) });
  if (input.ruleId) pairs.push({ targetType: 'alert_rule', targetId: String(input.ruleId) });
  if (!pairs.length) return [];

  const seen = new Set<string>();
  const uniq = pairs.filter((p) => {
    const k = `${p.targetType}:${p.targetId}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const created: WatchHit[] = [];
  for (const p of uniq) {
    const items = await pool.query(
      `SELECT id, user_id, notify_enabled,
              COALESCE(notify_webhook, '') AS notify_webhook,
              COALESCE(notify_email, '') AS notify_email
       FROM watch_items
       WHERE target_type = $1 AND target_id = $2`,
      [p.targetType, p.targetId]
    ).catch(async () =>
      pool.query(
        `SELECT id, user_id, notify_enabled FROM watch_items
         WHERE target_type = $1 AND target_id = $2`,
        [p.targetType, p.targetId]
      )
    );
    for (const item of items.rows) {
      const res = await pool.query(
        `INSERT INTO watch_hits (watch_item_id, user_id, alert_id, kind, summary, detail)
         VALUES ($1, $2, $3, 'alert', $4, $5::jsonb)
         RETURNING *`,
        [
          item.id,
          item.user_id,
          input.alertId || null,
          (input.summary || '').slice(0, 500),
          JSON.stringify({
            ...(input.detail || {}),
            targetType: p.targetType,
            targetId: p.targetId,
            areaId: input.areaId || (input.detail as any)?.areaId || null,
            ruleId: input.ruleId || null,
            notifyEnabled: item.notify_enabled !== false,
          }),
        ]
      );
      if (!res.rows[0]) continue;
      try {
        await pool.query(
          `UPDATE watch_items SET last_hit_at = NOW() WHERE id = $1`,
          [item.id]
        );
      } catch {
        /* column may be missing before migration */
      }
      const hit = mapHit({
        ...res.rows[0],
        target_type: p.targetType,
        target_id: p.targetId,
      });
      created.push(hit);
      if (item.notify_enabled !== false) {
        broadcast('watchlist:hit', hit);
        void dispatchWatchNotify({
          hit,
          webhook: item.notify_webhook || '',
          email: item.notify_email || '',
          notifyEnabled: true,
        });
      }
    }
  }
  return created;
}
