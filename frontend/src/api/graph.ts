import client from './client';
import type { GraphData } from '@/types/graph';

export function getGraph() {
  return client.get<GraphData>('/graph');
}

export function getContext(type: string, id: string) {
  return client.get<any>(('/graph/context'), { params: { type, id } });
}
