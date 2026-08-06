import client from './client';
import type { GraphData } from '@/types/graph';

export type GraphSource = 'ontology' | 'legacy' | 'all';

export interface GraphQueryOpts {
  center?: string;
  depth?: number;
  relTypes?: string[];
  limit?: number;
}

export function getGraph(source: GraphSource = 'ontology', opts: GraphQueryOpts = {}) {
  return client.get<GraphData & { source?: GraphSource; centerId?: string }>('/graph', {
    params: {
      source,
      center: opts.center || undefined,
      depth: opts.depth,
      limit: opts.limit,
      relTypes: opts.relTypes?.length ? opts.relTypes.join(',') : undefined,
    },
  });
}

export function getContext(type: string, id: string) {
  return client.get<any>('/graph/context', { params: { type, id } });
}
