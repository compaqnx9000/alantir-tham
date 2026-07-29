import client from './client';
import type { Sensor } from '@/types/geo';

export function getSensors() {
  return client.get<Sensor[]>('/sensors');
}
