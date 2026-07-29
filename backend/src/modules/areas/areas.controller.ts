import { Request, Response, Router } from 'express';
import * as areas from './areas.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const data = await areas.listAreas();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const area = await areas.createArea(req.body);
    res.status(201).json(area);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
});

router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const area = await areas.getAreaById(req.params.id);
    if (!area) return res.status(404).json({ message: 'Not found' });
    res.json(area);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const area = await areas.updateArea(req.params.id, req.body);
    if (!area) return res.status(404).json({ message: 'Not found' });
    res.json(area);
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    await areas.deleteArea(req.params.id);
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id/targets', requireAuth, async (req: Request, res: Response) => {
  try {
    const targets = await areas.findTargetsInArea(req.params.id);
    res.json(targets);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/contains', requireAuth, async (req: Request, res: Response) => {
  try {
    const { lon, lat } = req.body;
    if (lon == null || lat == null) {
      return res.status(400).json({ message: 'lon and lat required' });
    }
    const data = await areas.findPointInAreas(Number(lon), Number(lat));
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/nearby/targets', requireAuth, async (req: Request, res: Response) => {
  try {
    const lon = Number(req.query.lon);
    const lat = Number(req.query.lat);
    const radius = Number(req.query.radius);
    if (Number.isNaN(lon) || Number.isNaN(lat) || Number.isNaN(radius)) {
      return res.status(400).json({ message: 'lon, lat and radius required' });
    }
    const targets = await areas.findNearbyTargets(lon, lat, radius);
    res.json(targets);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
