import { Request, Response, Router } from 'express';
import * as inv from './investigations.service';
import { requireAuth } from '../../middleware/auth.middleware';
import {
  assertInvestigationAccess,
  canViewAll,
} from '../acl/acl';
import { auditReq } from '../audit/audit.service';
import { listActivity, writeActivity } from '../activity/activity.service';
import coaRouter from '../coa/coa.controller';

const router = Router();
router.use(requireAuth);

router.use('/:id/coa', coaRouter);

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
    auditReq(req, {
      action: 'investigation.create',
      entityType: 'investigation',
      entityId: row.id,
      investigationId: row.id,
      summary: `Created investigation "${row.title}"`,
    });
    void writeActivity({
      investigationId: row.id,
      actorId: req.user?.id,
      actorUsername: req.user?.username,
      kind: 'created',
      body: `Created case "${row.title}"`,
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
    auditReq(req, {
      action: 'investigation.from_alert',
      entityType: 'alert',
      entityId: req.params.alertId,
      investigationId: data?.investigation?.id || null,
      summary: `Investigate from alert ${req.params.alertId.slice(0, 8)}`,
      detail: {
        alertId: req.params.alertId,
        taskId: data?.task?.id,
        pinned: data?.pinned,
        reused: data?.reused,
      },
    });
    if (data?.investigation?.id) {
      void writeActivity({
        investigationId: data.investigation.id,
        actorId: req.user?.id,
        actorUsername: req.user?.username,
        kind: 'from_alert',
        body: `Opened from alert ${req.params.alertId.slice(0, 8)}`,
        detail: { alertId: req.params.alertId, taskId: data?.task?.id },
      });
    }
    res.status(201).json({ ok: true, data });
  } catch (err: any) {
    const status = err?.message === 'Alert not found' ? 404 : statusOf(err);
    res.status(status).json({ ok: false, message: err.message });
  }
});

/** GET /api/investigations/:id/activity */
router.get('/:id/activity', async (req: Request, res: Response) => {
  try {
    await assertInvestigationAccess(req.user, req.params.id, 'read');
    const data = await listActivity(
      req.params.id,
      req.query.limit ? Number(req.query.limit) : 50
    );
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations/:id/activity — add comment */
router.post('/:id/activity', async (req: Request, res: Response) => {
  try {
    await assertInvestigationAccess(req.user, req.params.id, 'write');
    const body = String(req.body?.body || req.body?.text || '').trim();
    if (!body) return res.status(400).json({ ok: false, message: 'body required' });
    const row = await writeActivity({
      investigationId: req.params.id,
      actorId: req.user?.id,
      actorUsername: req.user?.username,
      kind: 'comment',
      body,
    });
    const data = await listActivity(req.params.id, 50);
    res.status(201).json({ ok: true, data, created: row });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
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
    auditReq(req, {
      action: 'investigation.share',
      entityType: 'investigation',
      entityId: req.params.id,
      investigationId: req.params.id,
      summary: `Shared investigation with user ${userId.slice(0, 8)} as ${role}`,
      detail: { userId, role },
    });
    void writeActivity({
      investigationId: req.params.id,
      actorId: req.user?.id,
      actorUsername: req.user?.username,
      kind: 'share',
      body: `Shared with member as ${role}`,
      detail: { userId, role },
    });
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
    auditReq(req, {
      action: 'investigation.unshare',
      entityType: 'investigation',
      entityId: req.params.id,
      investigationId: req.params.id,
      summary: `Removed member ${req.params.userId.slice(0, 8)}`,
      detail: { userId: req.params.userId },
    });
    void writeActivity({
      investigationId: req.params.id,
      actorId: req.user?.id,
      actorUsername: req.user?.username,
      kind: 'unshare',
      body: `Removed member`,
      detail: { userId: req.params.userId },
    });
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
    const keys = Object.keys(body).filter((k) => body[k] !== undefined);
    auditReq(req, {
      action: 'investigation.update',
      entityType: 'investigation',
      entityId: req.params.id,
      investigationId: req.params.id,
      summary: `Updated investigation (${keys.join(', ') || 'fields'})`,
      detail: { fields: keys },
    });
    if (body.mapState != null || body.map_state != null) {
      void writeActivity({
        investigationId: req.params.id,
        actorId: req.user?.id,
        actorUsername: req.user?.username,
        kind: 'map_save',
        body: 'Saved investigation map state',
      });
    } else if (keys.length) {
      void writeActivity({
        investigationId: req.params.id,
        actorId: req.user?.id,
        actorUsername: req.user?.username,
        kind: 'update',
        body: `Updated ${keys.join(', ')}`,
        detail: { fields: keys },
      });
    }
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
    auditReq(req, {
      action: 'investigation.pin',
      entityType: 'object',
      entityId: String(objectId),
      investigationId: req.params.id,
      summary: `Pinned object ${String(objectId).slice(0, 8)}`,
      detail: { objectId, note: req.body?.note || '' },
    });
    void writeActivity({
      investigationId: req.params.id,
      actorId: req.user?.id,
      actorUsername: req.user?.username,
      kind: 'pin',
      body: `Pinned object ${String(objectId).slice(0, 8)}`,
      detail: { objectId },
    });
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
    auditReq(req, {
      action: 'investigation.unpin',
      entityType: 'object',
      entityId: req.params.objectId,
      investigationId: req.params.id,
      summary: `Unpinned object ${req.params.objectId.slice(0, 8)}`,
    });
    void writeActivity({
      investigationId: req.params.id,
      actorId: req.user?.id,
      actorUsername: req.user?.username,
      kind: 'unpin',
      body: `Unpinned object ${req.params.objectId.slice(0, 8)}`,
      detail: { objectId: req.params.objectId },
    });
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
    auditReq(req, {
      action: 'investigation.delete',
      entityType: 'investigation',
      entityId: req.params.id,
      investigationId: req.params.id,
      summary: `Deleted investigation ${req.params.id.slice(0, 8)}`,
    });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

export default router;
