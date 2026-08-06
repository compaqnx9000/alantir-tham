import { Request, Response, Router } from 'express';
import * as inv from './investigations.service';

const router = Router();

/** GET /api/investigations */
router.get('/', async (req: Request, res: Response) => {
  try {
    const data = await inv.listInvestigations(
      req.query.limit ? Number(req.query.limit) : 50
    );
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations */
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const row = await inv.createInvestigation({
      title: body.title,
      notes: body.notes,
    });
    res.status(201).json({ ok: true, data: row });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations/ensure-default — get or create open investigation */
router.post('/ensure-default', async (_req: Request, res: Response) => {
  try {
    const row = await inv.ensureDefaultInvestigation();
    res.json({ ok: true, data: row });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/**
 * POST /api/investigations/from-alert/:alertId
 * Closed loop: task + SOP notes + case + pin area/alert evidence + optional ack.
 */
router.post('/from-alert/:alertId', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const data = await inv.investigateFromAlert(req.params.alertId, {
      assignee: body.assignee || null,
      userId: body.userId || (req as any).user?.id || null,
      ack: body.ack !== false,
      investigationId: body.investigationId || null,
    });
    res.status(201).json({ ok: true, data });
  } catch (err: any) {
    const status = err?.message === 'Alert not found' ? 404 : 400;
    res.status(status).json({ ok: false, message: err.message });
  }
});

/** GET /api/investigations/:id */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const data = await inv.getInvestigation(req.params.id);
    if (!data) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** PATCH /api/investigations/:id */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const row = await inv.updateInvestigation(req.params.id, {
      title: body.title,
      status: body.status,
      notes: body.notes,
    });
    if (!row) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true, data: row });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations/:id/objects — pin object */
router.post('/:id/objects', async (req: Request, res: Response) => {
  try {
    const objectId = req.body?.objectId || req.body?.object_id;
    if (!objectId) return res.status(400).json({ ok: false, message: 'objectId required' });
    await inv.pinObject(req.params.id, String(objectId), req.body?.note || '');
    const data = await inv.getInvestigation(req.params.id);
    res.status(201).json({ ok: true, data });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

/** DELETE /api/investigations/:id/objects/:objectId */
router.delete('/:id/objects/:objectId', async (req: Request, res: Response) => {
  try {
    await inv.unpinObject(req.params.id, req.params.objectId);
    const data = await inv.getInvestigation(req.params.id);
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

/** DELETE /api/investigations/:id */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const ok = await inv.deleteInvestigation(req.params.id);
    if (!ok) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

export default router;
