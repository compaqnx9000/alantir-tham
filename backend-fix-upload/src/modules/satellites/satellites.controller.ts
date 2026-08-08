import { Request, Response, Router } from 'express';
import { listSatellites, computeAndStoreOrbit, getOrbitPoints } from './satellites.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const satellites = await listSatellites();
    res.json(satellites);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id/orbit', requireAuth, async (req: Request, res: Response) => {
  try {
    const minutes = req.query.minutes ? parseInt(req.query.minutes as string, 10) : 90;
    const step = req.query.step ? parseInt(req.query.step as string, 10) : 1;
    const points = await computeAndStoreOrbit(req.params.id, minutes, step);
    res.json(points);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id/orbit/points', requireAuth, async (req: Request, res: Response) => {
  try {
    const points = await getOrbitPoints(req.params.id);
    res.json(points);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
