import { Request, Response, Router } from 'express';
import { requireAuth, requirePermission } from '../../middleware/auth.middleware';
import * as audit from './audit.service';

const router = Router();
router.use(requireAuth);

/**
 * GET /api/audit
 * Admins / view:all analysts can browse the trust trail.
 */
router.get('/', requirePermission('view:all'), async (req: Request, res: Response) => {
  try {
    const successRaw = req.query.success;
    let success: boolean | undefined;
    if (successRaw === 'true' || successRaw === '1') success = true;
    if (successRaw === 'false' || successRaw === '0') success = false;
    const data = await audit.listAudit({
      limit: req.query.limit ? Number(req.query.limit) : 50,
      action: typeof req.query.action === 'string' ? req.query.action : undefined,
      actorId: typeof req.query.actorId === 'string' ? req.query.actorId : undefined,
      investigationId:
        typeof req.query.investigationId === 'string' ? req.query.investigationId : undefined,
      entityType: typeof req.query.entityType === 'string' ? req.query.entityType : undefined,
      entityId: typeof req.query.entityId === 'string' ? req.query.entityId : undefined,
      success,
    });
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

export default router;
