import client from './client';
import type { Area } from '@/types/geo';

export function getAreas() {
  return client.get<Area[]>('/areas');
}

export function createArea(area: {
  name: string;
  type: string;
  coordinates: number[][];
  attributes?: Record<string, any>;
}) {
  return client.post<Area>('/areas', area);
}

export function updateArea(
  id: string,
  area: {
    name?: string;
    type?: string;
    coordinates?: number[][];
    attributes?: Record<string, any>;
  }
) {
  return client.put<Area>(`/areas/${id}`, area);
}

export function deleteArea(id: string) {
  return client.delete(`/areas/${id}`);
}

export function getTargetsInArea(id: string) {
  return client.get(`/areas/${id}/targets`);
}
