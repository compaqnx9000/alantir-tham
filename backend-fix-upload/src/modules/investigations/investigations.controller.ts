import { Request, Response, Router } from 'express';
import * as inv from './investigations.service';
import { requireAuth } from '../../middleware/auth.middleware';
import {
  assertInvestigationAccess,
  canViewAll,
} from '../acl/acl';

const router = Router();
router.use(requireAuth);

function statusOf(err: any) {
  return err?.status === 403 ? 403 : err?.status === 404 ? 404 : 400;
}

/** GET /api/investigations */
router.get('/', async (req: Request, res: Response) => {
  try {
    const data = await inv.listInvestigations(req.query.limit ? Number(req.query.limit) : 50, {
      userId: req.user?.id || null,
      viewAll: canViewAll(req.user),
    });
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
      ownerId: req.user?.id || null,
      visibility: body.visibility,
    });
    res.status(201).json({ ok: true, data: row });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations/ensure-default — get or create open investigation for me */
router.post('/ensure-default', async (req: Request, res: Response) => {
  try {
    const row = await inv.ensureDefaultInvestigation(req.user?.id || null);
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
    if (body.investigationId) {
      await assertInvestigationAccess(req.user, String(body.investigationId), 'write');
    }
    const data = await inv.investigateFromAlert(req.params.alertId, {
      assignee: body.assignee || null,
      userId: req.user?.id || body.userId || null,
      ack: body.ack !== false,
      investigationId: body.investigationId || null,
    });
    if (data?.investigation) {
      data.investigation.myRole =
        (await assertInvestigationAccess(req.user, data.investigation.id, 'read')) || 'owner';
    }
    res.status(201).json({ ok: true, data });
  } catch (err: any) {
    const status = err?.message === 'Alert not found' ? 404 : statusOf(err);
    res.status(status).json({ ok: false, message: err.message });
  }
});

/** GET /api/investigations/:id/members */
router.get('/:id/members', async (req: Request, res: Response) => {
  try {
    await assertInvestigationAccess(req.user, req.params.id, 'read');
    const data = await inv.listMembers(req.params.id);
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations/:id/members — share with user */
router.post('/:id/members', async (req: Request, res: Response) => {
  try {
    await assertInvestigationAccess(req.user, req.params.id, 'admin');
    const userId = String(req.body?.userId || req.body?.user_id || '').trim();
    const role = (req.body?.role || 'viewer') as 'viewer' | 'editor' | 'owner';
    if (!['viewer', 'editor', 'owner'].includes(role)) {
      return res.status(400).json({ ok: false, message: 'Invalid role' });
    }
    const data = await inv.addMember(req.params.id, userId, role);
    res.status(201).json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** DELETE /api/investigations/:id/members/:userId */
router.delete('/:id/members/:userId', async (req: Request, res: Response) => {
  try {
    await assertInvestigationAccess(req.user, req.params.id, 'admin');
    const data = await inv.removeMember(req.params.id, req.params.userId);
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** GET /api/investigations/:id */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const access = await assertInvestigationAccess(req.user, req.params.id, 'read');
    const data = await inv.getInvestigation(req.params.id);
    if (!data) return res.status(404).json({ ok: false, message: 'Not found' });
    data.investigation.myRole = access;
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** PATCH /api/investigations/:id */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const access = await assertInvestigationAccess(req.user, req.params.id, 'write');
    const body = req.body || {};
    const row = await inv.updateInvestigation(req.params.id, {
      title: body.title,
      status: body.status,
      notes: body.notes,
      mapState: body.mapState ?? body.map_state,
      visibility: body.visibility,
    });
    if (!row) return res.status(404).json({ ok: false, message: 'Not found' });
    row.myRole = access;
    res.json({ ok: true, data: row });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations/:id/objects — pin object */
router.post('/:id/objects', async (req: Request, res: Response) => {
  try {
    const access = await assertInvestigationAccess(req.user, req.params.id, 'write');
    const objectId = req.body?.objectId || req.body?.object_id;
    if (!objectId) return res.status(400).json({ ok: false, message: 'objectId required' });
    await inv.pinObject(req.params.id, String(objectId), req.body?.note || '');
    const data = await inv.getInvestigation(req.params.id);
    if (data) data.investigation.myRole = access;
    res.status(201).json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** DELETE /api/investigations/:id/objects/:objectId */
router.delete('/:id/objects/:objectId', async (req: Request, res: Response) => {
  try {
    const access = await assertInvestigationAccess(req.user, req.params.id, 'write');
    await inv.unpinObject(req.params.id, req.params.objectId);
    const data = await inv.getInvestigation(req.params.id);
    if (data) data.investigation.myRole = access;
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** DELETE /api/investigations/:id */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    await assertInvestigationAccess(req.user, req.params.id, 'admin');
    const ok = await inv.deleteInvestigation(req.params.id);
    if (!ok) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

export default router;
