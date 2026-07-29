import { Request, Response, Router } from 'express';
import { listLatestIot } from './iot.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.get('/latest', requireAuth, async (req: Request, res: Response) => {
  try {
    const sensorId = (req.query.sensor_id as string) || undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
    const data = await listLatestIot(sensorId, limit);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
