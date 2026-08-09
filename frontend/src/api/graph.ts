import client from './client';
import type { GraphData } from '@/types/graph';

export type GraphSource = 'ontology' | 'legacy' | 'all';

export interface GraphQueryOpts {
  center?: string;
  depth?: number;
  relTypes?: string[];
  limit?: number;
  asOf?: string;
  minConfidence?: number;
}

export function getGraph(source: GraphSource = 'ontology', opts: GraphQueryOpts = {}) {
  return client.get<GraphData & { source?: GraphSource; centerId?: string }>('/graph', {
    params: {
      source,
      center: opts.center || undefined,
      depth: opts.depth,
      limit: opts.limit,
      relTypes: opts.relTypes?.length ? opts.relTypes.join(',') : undefined,
      asOf: opts.asOf || undefined,
      minConfidence:
        opts.minConfidence != null && opts.minConfidence > 0
          ? opts.minConfidence
          : undefined,
    },
  });
}

export function getContext(type: string, id: string, asOf?: string) {
  return client.get<any>('/graph/context', {
    params: { type, id, asOf: asOf || undefined },
  });
}

export interface GraphPathResult {
  found: boolean;
  fromId: string;
  toId: string;
  hops: number;
  path: string[];
  nodes: GraphData['nodes'];
  edges: GraphData['edges'];
}

export function getGraphPath(opts: {
  from: string;
  to: string;
  maxDepth?: number;
  relTypes?: string[];
  asOf?: string;
  minConfidence?: number;
}) {
  return client.get<GraphPathResult>('/graph/path', {
    params: {
      from: opts.from,
      to: opts.to,
      maxDepth: opts.maxDepth,
      relTypes: opts.relTypes?.length ? opts.relTypes.join(',') : undefined,
      asOf: opts.asOf || undefined,
      minConfidence:
        opts.minConfidence != null && opts.minConfidence > 0
          ? opts.minConfidence
          : undefined,
    },
  });
}
