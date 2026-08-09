import { Request, Response, Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import * as views from './views.service';

const router = Router();
router.use(requireAuth);

function statusOf(err: any) {
  return err?.status === 403 ? 403 : err?.status === 404 ? 404 : 400;
}

/** GET /api/views */
router.get('/', async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const data = await views.listViews(req.user);
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/views */
router.post('/', async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const body = req.body || {};
    const row = await views.createView({
      name: body.name,
      ownerId: req.user.id,
      state: body.state || {},
      visibility: body.visibility,
      investigationId: body.investigationId ?? body.investigation_id ?? null,
    });
    res.status(201).json({ ok: true, data: row });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

/** GET /api/views/:id */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const row = await views.getView(req.user, req.params.id);
    if (!row) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true, data: row });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** PATCH /api/views/:id */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const body = req.body || {};
    const row = await views.updateView(req.user, req.params.id, {
      name: body.name,
      state: body.state,
      visibility: body.visibility,
      investigationId: body.investigationId ?? body.investigation_id,
    });
    if (!row) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true, data: row });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** DELETE /api/views/:id */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const ok = await views.deleteView(req.user, req.params.id);
    if (!ok) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** POST /api/views/:id/members — share view with a user */
router.post('/:id/members', async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ ok: false, message: 'Unauthorized' });
    const userId = String(req.body?.userId || req.body?.user_id || '').trim();
    if (!userId) return res.status(400).json({ ok: false, message: 'userId required' });
    await views.shareView(req.user, req.params.id, userId);
    const row = await views.getView(req.user, req.params.id);
    res.status(201).json({ ok: true, data: row });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

export default router;
