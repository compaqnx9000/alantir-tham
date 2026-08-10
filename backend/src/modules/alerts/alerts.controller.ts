import { Request, Response, Router } from 'express';
import * as alertService from './alerts.service';
import { requireAuth, requireAnyPermission } from '../../middleware/auth.middleware';
import { auditReq } from '../audit/audit.service';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: Request, res: Response) => {
  try {
    const status = (req.query.status as string) || undefined;
    const before = (req.query.before as string) || undefined;
    const objectId = (req.query.objectId as string) || undefined;
    const alerts = await alertService.listAlerts(status, before, objectId);
    res.json(alerts);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const alert = await alertService.getAlertDetails(req.params.id);
    if (!alert) return res.status(404).json({ message: 'Not found' });
    res.json(alert);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.post(
  '/:id/ack',
  requireAnyPermission('alerts:ack', 'view:all'),
  async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id || (req.body?.userId as string) || '';
    const alert = await alertService.ackAlert(req.params.id, userId);
    if (!alert) return res.status(404).json({ message: 'Not found' });
    auditReq(req, {
      action: 'alert.ack',
      entityType: 'alert',
      entityId: req.params.id,
      summary: `Acked alert ${req.params.id.slice(0, 8)}`,
    });
    res.json(alert);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
  }
);

router.post(
  '/:id/resolve',
  requireAnyPermission('alerts:ack', 'view:all'),
  async (req: Request, res: Response) => {
  try {
    const alert = await alertService.resolveAlert(req.params.id);
    if (!alert) return res.status(404).json({ message: 'Not found' });
    auditReq(req, {
      action: 'alert.resolve',
      entityType: 'alert',
      entityId: req.params.id,
      summary: `Resolved alert ${req.params.id.slice(0, 8)}`,
    });
    res.json(alert);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
  }
);

export default router;
