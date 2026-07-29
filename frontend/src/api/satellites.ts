import client from './client';
import type { Satellite, SatellitePosition } from '@/types/satellite';

export function getSatellites() {
  return client.get<Satellite[]>('/satellites');
}

export function getOrbitPoints(satelliteId: string, minutes = 90) {
  return client.get<SatellitePosition[]>(`/satellites/${satelliteId}/orbit`, {
    params: { minutes },
  });
}
