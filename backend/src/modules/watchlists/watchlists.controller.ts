import { Request, Response, Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { auditReq } from '../audit/audit.service';
import * as watchlists from './watchlists.service';
import type { WatchTargetType } from './watchlists.service';

const router = Router();
router.use(requireAuth);

function parseType(raw: unknown): WatchTargetType | null {
  const t = String(raw || '').trim();
  if (t === 'object' || t === 'area' || t === 'alert_rule') return t;
  return null;
}

/** GET /api/watchlists */
router.get('/', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const data = await watchlists.listWatchItems(req.user.id);
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** GET /api/watchlists/hits */
router.get('/hits', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const limit = req.query.limit != null ? Number(req.query.limit) : 50;
    const watchItemId = req.query.watchItemId
      ? String(req.query.watchItemId)
      : req.query.watch_item_id
        ? String(req.query.watch_item_id)
        : null;
    const data = await watchlists.listWatchHits(req.user.id, { limit, watchItemId });
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/watchlists/hits/read — mark hits read */
router.post('/hits/read', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const body = req.body || {};
    const count = await watchlists.markHitsRead(req.user.id, {
      all: Boolean(body.all),
      hitIds: Array.isArray(body.hitIds) ? body.hitIds.map(String) : undefined,
      watchItemId: body.watchItemId || body.watch_item_id || null,
    });
    res.json({ ok: true, data: { count } });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** PATCH /api/watchlists/:id — note / notify */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const body = req.body || {};
    const prev = (await watchlists.listWatchItems(req.user.id)).find((x) => x.id === req.params.id);
    const row = await watchlists.patchWatchItem(req.user.id, req.params.id, {
      note: body.note,
      notifyEnabled:
        body.notifyEnabled != null
          ? Boolean(body.notifyEnabled)
          : body.notify_enabled != null
            ? Boolean(body.notify_enabled)
            : undefined,
      notifyWebhook: body.notifyWebhook ?? body.notify_webhook,
      notifyEmail: body.notifyEmail ?? body.notify_email,
    });
    if (!row) return res.status(404).json({ ok: false, message: 'Not found' });

    if (
      body.notifyEnabled != null ||
      body.notify_enabled != null
    ) {
      const enabled = row.notifyEnabled !== false;
      const was = prev ? prev.notifyEnabled !== false : true;
      if (enabled !== was) {
        auditReq(req, {
          action: enabled ? 'watchlist.unmute' : 'watchlist.mute',
          entityType: 'watch_item',
          entityId: row.id,
          summary: `${enabled ? 'Unmuted' : 'Muted'} watch ${row.targetType}:${row.targetId.slice(0, 8)}`,
          detail: {
            targetType: row.targetType,
            targetId: row.targetId,
            notifyEnabled: enabled,
          },
        });
      }
    }
    if (body.notifyWebhook != null || body.notify_webhook != null || body.notifyEmail != null || body.notify_email != null) {
      auditReq(req, {
        action: 'watchlist.notify_channels',
        entityType: 'watch_item',
        entityId: row.id,
        summary: `Updated notify channels for ${row.targetType}:${row.targetId.slice(0, 8)}`,
        detail: {
          hasWebhook: Boolean(row.notifyWebhook),
          hasEmail: Boolean(row.notifyEmail),
        },
      });
    }

    res.json({ ok: true, data: row });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** GET /api/watchlists/check?targetType=&targetId= */
router.get('/check', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const targetType = parseType(req.query.targetType ?? req.query.target_type);
    const targetId = String(req.query.targetId ?? req.query.target_id ?? '').trim();
    if (!targetType || !targetId) {
      return res.status(400).json({ ok: false, message: 'targetType and targetId required' });
    }
    const watching = await watchlists.isWatching(req.user.id, targetType, targetId);
    res.json({ ok: true, data: { watching } });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/watchlists  { targetType, targetId, note? } */
router.post('/', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const body = req.body || {};
    const targetType = parseType(body.targetType ?? body.target_type);
    const targetId = String(body.targetId ?? body.target_id ?? '').trim();
    if (!targetType || !targetId) {
      return res.status(400).json({ ok: false, message: 'targetType and targetId required' });
    }
    const row = await watchlists.addWatchItem({
      userId: req.user.id,
      targetType,
      targetId,
      note: body.note,
    });
    auditReq(req, {
      action: 'watchlist.add',
      entityType: 'watch_item',
      entityId: row.id,
      summary: `Added watch ${targetType}:${targetId.slice(0, 8)}`,
      detail: { targetType, targetId },
    });
    res.status(201).json({ ok: true, data: row });
  } catch (err: any) {
    const status = err?.status === 404 ? 404 : err?.status === 400 ? 400 : 500;
    res.status(status).json({ ok: false, message: err.message });
  }
});

/** DELETE /api/watchlists/by-target/:targetType/:targetId */
router.delete('/by-target/:targetType/:targetId', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const targetType = parseType(req.params.targetType);
    if (!targetType) return res.status(400).json({ ok: false, message: 'invalid targetType' });
    const ok = await watchlists.removeWatchByTarget(
      req.user.id,
      targetType,
      req.params.targetId
    );
    if (!ok) return res.status(404).json({ ok: false, message: 'Not found' });
    auditReq(req, {
      action: 'watchlist.remove',
      entityType: 'watch_item',
      entityId: null,
      summary: `Removed watch ${targetType}:${String(req.params.targetId).slice(0, 8)}`,
      detail: { targetType, targetId: req.params.targetId },
    });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** DELETE /api/watchlists/:id */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const items = await watchlists.listWatchItems(req.user.id);
    const prev = items.find((x) => x.id === req.params.id);
    const ok = await watchlists.removeWatchItem(req.user.id, req.params.id);
    if (!ok) return res.status(404).json({ ok: false, message: 'Not found' });
    auditReq(req, {
      action: 'watchlist.remove',
      entityType: 'watch_item',
      entityId: req.params.id,
      summary: prev
        ? `Removed watch ${prev.targetType}:${prev.targetId.slice(0, 8)}`
        : `Removed watch ${req.params.id.slice(0, 8)}`,
      detail: prev
        ? { targetType: prev.targetType, targetId: prev.targetId }
        : undefined,
    });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

export default router;
