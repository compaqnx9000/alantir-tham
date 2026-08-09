import { Request, Response, Router } from 'express';
import { listActiveTracks, getTrackPoints } from './tracks.service';
import { requireAuth, requireAnyPermission } from '../../middleware/auth.middleware';

const router = Router();
const canReadTracks = [requireAuth, requireAnyPermission('tracks:read', 'view:all')];

function parseAsOf(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

router.get('/', ...canReadTracks, async (req: Request, res: Response) => {
  try {
    const tracks = await listActiveTracks(parseAsOf(req.query.asOf));
    res.json(tracks);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id/points', ...canReadTracks, async (req: Request, res: Response) => {
  try {
    const points = await getTrackPoints(req.params.id, parseAsOf(req.query.asOf));
    res.json(points);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
