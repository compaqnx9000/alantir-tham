import { Request, Response, Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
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
    const data = await watchlists.listWatchHits(req.user.id, limit);
    res.json({ ok: true, data });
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
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** DELETE /api/watchlists/:id */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const ok = await watchlists.removeWatchItem(req.user.id, req.params.id);
    if (!ok) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

export default router;
