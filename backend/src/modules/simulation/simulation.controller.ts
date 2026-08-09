import { Router, Request, Response } from 'express';
import { requireAuth, requireAnyPermission } from '../../middleware/auth.middleware';
import { triggerAreaEntryNow } from './simulator.service';

const router = Router();

/** Manually force an outside→inside detection so area-entry rules fire. */
router.post(
  '/trigger-entry',
  requireAuth,
  requireAnyPermission('settings:manage', 'view:all'),
  async (_req: Request, res: Response) => {
    try {
      const result = await triggerAreaEntryNow();
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

export default router;
