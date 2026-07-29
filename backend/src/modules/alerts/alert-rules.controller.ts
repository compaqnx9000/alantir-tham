import { Request, Response, Router } from 'express';
import * as ruleService from './alert-rules.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const rules = await ruleService.listRules();
    res.json(rules);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const rule = await ruleService.createRule(req.body);
    res.status(201).json(rule);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const rule = await ruleService.updateRule(req.params.id, req.body);
    if (!rule) return res.status(404).json({ message: 'Not found' });
    res.json(rule);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    await ruleService.deleteRule(req.params.id);
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
