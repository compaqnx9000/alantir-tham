import { Request, Response, Router } from 'express';
import * as ruleService from './alert-rules.service';
import { requireAuth, requireAnyPermission } from '../../middleware/auth.middleware';
import { auditReq } from '../audit/audit.service';

const router = Router();
router.use(requireAuth);

router.get('/', async (_req: Request, res: Response) => {
  try {
    const rules = await ruleService.listRules();
    res.json(rules);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.post(
  '/',
  requireAnyPermission('alerts:manage', 'view:all'),
  async (req: Request, res: Response) => {
  try {
    const rule = await ruleService.createRule(req.body);
    auditReq(req, {
      action: 'alert_rule.create',
      entityType: 'alert_rule',
      entityId: (rule as any)?.id || null,
      summary: `Created alert rule "${(rule as any)?.name || ''}"`,
      detail: { name: (rule as any)?.name, ruleType: (rule as any)?.ruleType },
    });
    res.status(201).json(rule);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
  }
);

router.put(
  '/:id',
  requireAnyPermission('alerts:manage', 'view:all'),
  async (req: Request, res: Response) => {
  try {
    const rule = await ruleService.updateRule(req.params.id, req.body);
    if (!rule) return res.status(404).json({ message: 'Not found' });
    auditReq(req, {
      action: 'alert_rule.update',
      entityType: 'alert_rule',
      entityId: req.params.id,
      summary: `Updated alert rule ${req.params.id.slice(0, 8)}`,
      detail: { fields: Object.keys(req.body || {}) },
    });
    res.json(rule);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
  }
);

router.delete(
  '/:id',
  requireAnyPermission('alerts:manage', 'view:all'),
  async (req: Request, res: Response) => {
  try {
    await ruleService.deleteRule(req.params.id);
    auditReq(req, {
      action: 'alert_rule.delete',
      entityType: 'alert_rule',
      entityId: req.params.id,
      summary: `Deleted alert rule ${req.params.id.slice(0, 8)}`,
    });
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
  }
);

export default router;
