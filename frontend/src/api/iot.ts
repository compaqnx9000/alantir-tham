import client from './client';
import type { IotData } from '@/types/iot';

export function getLatestIot(sensorId?: string, limit = 20) {
  return client.get<IotData[]>('/iot/latest', {
    params: { sensor_id: sensorId, limit },
  });
}
