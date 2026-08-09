import { Request, Response, Router } from 'express';
import { insertIotData } from '../iot/iot.service';
import { processDetection } from '../tracks/tracks.service';
import { evaluateIotData, evaluateTrackPoint } from '../alerts/alert-engine.service';
import { broadcast } from '../websocket/websocket.service';
import { requireAuth, requireAnyPermission } from '../../middleware/auth.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireAnyPermission('settings:manage', 'view:all'));

router.post('/iot', async (req: Request, res: Response) => {
  try {
    const { sensor_id, timestamp, lon, lat, value_json } = req.body;
    if (!sensor_id || value_json === undefined) {
      return res.status(400).json({ message: 'sensor_id and value_json are required' });
    }

    const data = await insertIotData({
      sensor_id,
      timestamp,
      lon: lon ?? undefined,
      lat: lat ?? undefined,
      value_json,
    });

    await evaluateIotData(data);
    broadcast('iot:data', data);
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/detection', async (req: Request, res: Response) => {
  try {
    const { platform_id, sensor_id, timestamp, lon, lat, altitude, speed, heading, confidence } = req.body;
    if (!sensor_id || lon == null || lat == null) {
      return res.status(400).json({ message: 'sensor_id, lon and lat are required' });
    }
    const { track, point } = await processDetection({
      platform_id,
      sensor_id,
      timestamp,
      lon,
      lat,
      altitude,
      speed,
      heading,
      confidence,
    });
    if (track) {
      await evaluateTrackPoint(track, point);
      broadcast('track:update', track);
    }
    res.status(201).json(track);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
