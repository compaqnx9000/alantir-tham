import { Request, Response, Router } from 'express';
import * as coa from './coa.service';
import { requireAuth } from '../../middleware/auth.middleware';
import { assertInvestigationAccess } from '../acl/acl';
import { auditReq } from '../audit/audit.service';

const router = Router({ mergeParams: true });
router.use(requireAuth);

function statusOf(err: any) {
  return err?.status === 403 ? 403 : err?.status === 404 ? 404 : 400;
}

/** GET /api/investigations/:id/coa */
router.get('/', async (req: Request, res: Response) => {
  try {
    const investigationId = String(req.params.id || '');
    await assertInvestigationAccess(req.user, investigationId, 'read');
    const data = await coa.listCoaPlans(investigationId);
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations/:id/coa/generate */
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const investigationId = String(req.params.id || '');
    await assertInvestigationAccess(req.user, investigationId, 'write');
    const body = req.body || {};
    const data = await coa.generateCoaPlans({
      investigationId,
      alertId: body.alertId || null,
      createdBy: req.user?.id || null,
      actorUsername: req.user?.username || null,
      count: body.count ? Number(body.count) : 3,
      useAi: body.useAi !== false,
      authToken: req.headers.authorization?.replace(/^Bearer\s+/i, '') || null,
    });
    auditReq(req, {
      action: 'coa.generate',
      entityType: 'investigation',
      entityId: investigationId,
      investigationId,
      summary: `Generated ${data.length} COA plan(s)`,
      detail: {
        planIds: data.map((p) => p.id),
        source: data[0]?.source || 'template',
      },
    });
    res.status(201).json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations/:id/coa/:planId/select */
router.post('/:planId/select', async (req: Request, res: Response) => {
  try {
    const investigationId = String(req.params.id || '');
    await assertInvestigationAccess(req.user, investigationId, 'write');
    const data = await coa.selectCoaPlan({
      investigationId,
      planId: String(req.params.planId || ''),
      actorId: req.user?.id || null,
      actorUsername: req.user?.username || null,
    });
    auditReq(req, {
      action: 'coa.select',
      entityType: 'coa_plan',
      entityId: data.id,
      investigationId,
      summary: `Selected COA "${data.title}"`,
    });
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** POST /api/investigations/:id/coa/:planId/assign */
router.post('/:planId/assign', async (req: Request, res: Response) => {
  try {
    const investigationId = String(req.params.id || '');
    await assertInvestigationAccess(req.user, investigationId, 'write');
    const body = req.body || {};
    const data = await coa.assignCoaPlan({
      investigationId,
      planId: String(req.params.planId || ''),
      assignee: body.assignee || null,
      actorId: req.user?.id || null,
      actorUsername: req.user?.username || null,
    });
    auditReq(req, {
      action: 'coa.assign',
      entityType: 'coa_plan',
      entityId: data.plan.id,
      investigationId,
      summary: `Assigned tasks for COA "${data.plan.title}"`,
      detail: { taskIds: data.tasks.map((t) => t.id) },
    });
    res.status(201).json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

/** PATCH /api/investigations/:id/coa/:planId/result */
router.patch('/:planId/result', async (req: Request, res: Response) => {
  try {
    const investigationId = String(req.params.id || '');
    await assertInvestigationAccess(req.user, investigationId, 'write');
    const body = req.body || {};
    const data = await coa.writeCoaResult({
      investigationId,
      planId: String(req.params.planId || ''),
      resultNotes: body.resultNotes ?? body.notes ?? '',
      markExecuted: body.markExecuted !== false,
      actorId: req.user?.id || null,
      actorUsername: req.user?.username || null,
    });
    auditReq(req, {
      action: 'coa.result',
      entityType: 'coa_plan',
      entityId: data.id,
      investigationId,
      summary: `Wrote COA result for "${data.title}"`,
    });
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(statusOf(err)).json({ ok: false, message: err.message });
  }
});

export default router;
