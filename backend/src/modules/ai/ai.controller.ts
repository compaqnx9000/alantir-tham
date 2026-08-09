import { Request, Response, Router } from 'express';
import { analyze, askQuestion } from './ai.service';
import { requireAuth, requireAnyPermission } from '../../middleware/auth.middleware';

const router = Router();

router.post(
  '/ask',
  requireAuth,
  requireAnyPermission('analysis:read', 'view:all'),
  async (req: Request, res: Response) => {
    try {
      const { question, objectId, object_id } = req.body || {};
      if (!question) {
        return res.status(400).json({ message: 'question is required' });
      }
      const token = req.headers.authorization?.slice(7) || '';
      const oid = String(objectId || object_id || '').trim() || undefined;
      const result = await askQuestion(question, token, oid);
      res.json(result);
    } catch (err: any) {
      res.status(502).json({ message: err.message || 'AI service unavailable' });
    }
  }
);

router.post(
  '/analyze',
  requireAuth,
  requireAnyPermission('analysis:write', 'view:all'),
  async (req: Request, res: Response) => {
    try {
      const { type, question, context } = req.body || {};
      if (!type) {
        return res.status(400).json({ message: 'type is required' });
      }
      const token = req.headers.authorization?.slice(7) || '';
      const ctx =
        context && typeof context === 'object' && !Array.isArray(context)
          ? (context as Record<string, any>)
          : undefined;
      const result = await analyze(type, token, question || '', ctx);
      res.json(result);
    } catch (err: any) {
      res.status(502).json({ message: err.message || 'AI service unavailable' });
    }
  }
);

export default router;
