import { Request, Response, Router } from 'express';
import { listAreas } from './areas.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const areas = await listAreas();
    res.json(areas);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
