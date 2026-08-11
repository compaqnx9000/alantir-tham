import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as graphApi from '@/api/graph';
import type { GraphQueryOpts, GraphSource } from '@/api/graph';
import type { GraphData } from '@/types/graph';
import { useMissionClockStore } from '@/stores/missionClock';

export const DEFAULT_GRAPH_REL_TYPES = [
  'near',
  'located_in',
  'detected_near',
  'bound_for',
  'related_alert',
] as const;
export const GRAPH_REL_CHIP_TYPES = [
  ...DEFAULT_GRAPH_REL_TYPES,
  'same_as',
  'bound_for',
  'related_alert',
] as const;

export const useGraphStore = defineStore('graph', () => {
  const graph = ref<GraphData>({ nodes: [], edges: [] });
  const source = ref<GraphSource>('ontology');
  const context = ref<any>(null);
  const loading = ref(false);
  const centerId = ref<string | null>(null);
  const relTypes = ref<string[]>([...DEFAULT_GRAPH_REL_TYPES]);

  async function fetchGraph(
    nextSource: GraphSource = source.value,
    opts: GraphQueryOpts = {}
  ) {
    loading.value = true;
    source.value = nextSource;
    if (opts.center !== undefined) {
      centerId.value = opts.center || null;
    }
    if (opts.relTypes) {
      relTypes.value = [...opts.relTypes];
    }
    try {
      const center = opts.center !== undefined ? opts.center || undefined : centerId.value || undefined;
      const clock = useMissionClockStore();
      const { data } = await graphApi.getGraph(nextSource, {
        center,
        depth: opts.depth,
        limit: opts.limit,
        relTypes: opts.relTypes ?? relTypes.value,
        asOf: opts.asOf ?? (clock.isScrubbing ? clock.asOfIso : undefined),
      });
      graph.value = { nodes: data.nodes || [], edges: data.edges || [] };
      if (opts.center !== undefined) {
        centerId.value = opts.center || data.centerId || null;
      } else if (data.centerId) {
        centerId.value = data.centerId;
      }
      return data;
    } catch (err) {
      graph.value = { nodes: [], edges: [] };
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function fetchContext(type: string, id: string) {
    const clock = useMissionClockStore();
    const { data } = await graphApi.getContext(
      type,
      id,
      clock.isScrubbing ? clock.asOfIso : undefined
    );
    context.value = data;
  }

  function toggleRelType(rel: string) {
    const set = new Set(relTypes.value);
    if (set.has(rel)) {
      if (set.size <= 1) return;
      set.delete(rel);
    } else {
      set.add(rel);
    }
    // Prefer stable chip order
    const ordered = [...GRAPH_REL_CHIP_TYPES].filter((r) => set.has(r));
    for (const r of set) {
      if (!(GRAPH_REL_CHIP_TYPES as readonly string[]).includes(r)) ordered.push(r);
    }
    relTypes.value = ordered;
  }

  return {
    graph,
    source,
    context,
    loading,
    centerId,
    relTypes,
    fetchGraph,
    fetchContext,
    toggleRelType,
  };
});
