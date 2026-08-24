import { Router, Request, Response } from 'express';
import { requireAuth, requireAnyPermission } from '../../middleware/auth.middleware';
import { triggerAreaEntryNow } from './simulator.service';
import {
  ensureDrcScenarioAssets,
  getDrcScenarioStatus,
  startDrc10Min,
  stopDrcScenario,
} from './drc-scenario.service';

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

/**
 * POST /api/simulation/drc-10min
 * body: { mode?: 'fast' | 'realtime' }
 * Seeds DRC areas/camp and plays a 10-minute multi-indicator attack-warning scenario.
 */
router.post(
  '/drc-10min',
  requireAuth,
  requireAnyPermission('settings:manage', 'view:all'),
  async (req: Request, res: Response) => {
    try {
      const mode = req.body?.mode === 'realtime' ? 'realtime' : 'fast';
      const result = await startDrc10Min({ mode });
      res.status(result.ok ? 202 : 409).json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

/** GET /api/simulation/drc-10min/status */
router.get(
  '/drc-10min/status',
  requireAuth,
  requireAnyPermission('settings:manage', 'view:all', 'alerts:ack'),
  async (_req: Request, res: Response) => {
    res.json({ ok: true, data: getDrcScenarioStatus() });
  }
);

/** POST /api/simulation/drc-10min/stop */
router.post(
  '/drc-10min/stop',
  requireAuth,
  requireAnyPermission('settings:manage', 'view:all'),
  async (_req: Request, res: Response) => {
    res.json({ ok: true, ...stopDrcScenario() });
  }
);

/** POST /api/simulation/drc-10min/seed — only create areas/rules/camp, no timeline */
router.post(
  '/drc-10min/seed',
  requireAuth,
  requireAnyPermission('settings:manage', 'view:all'),
  async (_req: Request, res: Response) => {
    try {
      const assets = await ensureDrcScenarioAssets();
      res.json({ ok: true, data: assets });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

export default router;
