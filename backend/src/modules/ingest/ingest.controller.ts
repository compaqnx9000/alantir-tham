import { Request, Response, Router } from 'express';
import { insertIotData } from '../iot/iot.service';
import { broadcast } from '../websocket/websocket.service';

const router = Router();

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

    broadcast('iot:data', data);
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
