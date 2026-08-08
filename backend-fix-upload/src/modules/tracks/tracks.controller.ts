import { Request, Response, Router } from 'express';
import { listActiveTracks, getTrackPoints } from './tracks.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const tracks = await listActiveTracks();
    res.json(tracks);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id/points', requireAuth, async (req: Request, res: Response) => {
  try {
    const points = await getTrackPoints(req.params.id);
    res.json(points);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
