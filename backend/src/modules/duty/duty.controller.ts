import { Request, Response, Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { auditReq } from '../audit/audit.service';
import * as duty from './duty.service';

const router = Router();
router.use(requireAuth);

/** GET /api/duty/handoffs */
router.get('/handoffs', async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit != null ? Number(req.query.limit) : 30;
    const data = await duty.listHandoffs(limit);
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/duty/handoffs  { body } */
router.post('/handoffs', async (req: Request, res: Response) => {
  try {
    const data = await duty.createHandoff({
      authorId: req.user?.id || null,
      authorUsername: req.user?.username || null,
      body: req.body?.body || '',
    });
    auditReq(req, {
      action: 'duty.handoff',
      entityType: 'duty_handoff',
      entityId: data.id,
      summary: `Duty handoff by ${data.authorUsername || 'unknown'}`,
    });
    res.status(201).json({ ok: true, data });
  } catch (err: any) {
    const status = err?.status === 400 ? 400 : 500;
    res.status(status).json({ ok: false, message: err.message });
  }
});

export default router;
