import { Request, Response, Router } from 'express';
import { listSensors } from './sensors.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const sensors = await listSensors();
    res.json(sensors);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
