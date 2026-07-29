import { Request, Response, Router } from 'express';
import * as graph from './graph.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const data = await graph.buildGraph();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/context', requireAuth, async (req: Request, res: Response) => {
  try {
    const { type, id } = req.query;
    if (!type || !id) {
      return res.status(400).json({ message: 'type and id are required' });
    }
    const data = await graph.getEntityContext(type as string, id as string);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
