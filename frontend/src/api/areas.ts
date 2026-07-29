import client from './client';
import type { Area } from '@/types/geo';

export function getAreas() {
  return client.get<Area[]>('/areas');
}
