import { Request, Response, Router } from 'express';
import * as alertService from './alerts.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const status = (req.query.status as string) || undefined;
    const alerts = await alertService.listAlerts(status);
    res.json(alerts);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/:id/ack', requireAuth, async (req: Request, res: Response) => {
  try {
    const alert = await alertService.ackAlert(req.params.id, req.user?.id || '');
    if (!alert) return res.status(404).json({ message: 'Not found' });
    res.json(alert);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/:id/resolve', requireAuth, async (req: Request, res: Response) => {
  try {
    const alert = await alertService.resolveAlert(req.params.id);
    if (!alert) return res.status(404).json({ message: 'Not found' });
    res.json(alert);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
