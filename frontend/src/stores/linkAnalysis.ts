import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import * as graphApi from '@/api/graph';
import type { GraphPathResult } from '@/api/graph';
import { DEFAULT_GRAPH_REL_TYPES, GRAPH_REL_CHIP_TYPES } from '@/stores/graph';
import type { GraphEdge, GraphNode } from '@/types/graph';

export const useLinkAnalysisStore = defineStore('linkAnalysis', () => {
  const open = ref(false);
  const centerId = ref<string | null>(null);
  const centerLabel = ref('');
  const depth = ref(1);
  const relTypes = ref<string[]>([...DEFAULT_GRAPH_REL_TYPES]);
  const nodes = ref<GraphNode[]>([]);
  const edges = ref<GraphEdge[]>([]);
  const loading = ref(false);
  const error = ref('');
  const pathToId = ref<string | null>(null);
  const pathToLabel = ref('');
  const pathResult = ref<GraphPathResult | null>(null);
  const pathBusy = ref(false);
  const pathError = ref('');
  const mapVisible = ref(true);

  /** Nodes/edges to draw on the COP (expand neighborhood or path). */
  const mapNodes = computed(() => {
    if (!open.value || !mapVisible.value) return [] as GraphNode[];
    if (pathResult.value?.found) return pathResult.value.nodes;
    return nodes.value;
  });
  const mapEdges = computed(() => {
    if (!open.value || !mapVisible.value) return [] as GraphEdge[];
    if (pathResult.value?.found) return pathResult.value.edges;
    return edges.value;
  });
  const highlightIds = computed(() => {
    if (pathResult.value?.found) return new Set(pathResult.value.path);
    if (centerId.value) return new Set([centerId.value]);
    return new Set<string>();
  });

  function openPanel(opts?: {
    centerId?: string | null;
    centerLabel?: string;
    pathToId?: string | null;
    pathToLabel?: string;
  }) {
    open.value = true;
    if (opts?.centerId) {
      centerId.value = opts.centerId;
      centerLabel.value = opts.centerLabel || '';
    }
    if (opts?.pathToId) {
      pathToId.value = opts.pathToId;
      pathToLabel.value = opts.pathToLabel || '';
    }
  }

  function close() {
    open.value = false;
  }

  function setCenter(id: string, label?: string) {
    centerId.value = id;
    centerLabel.value = label || '';
    pathResult.value = null;
    pathError.value = '';
  }

  function setPathTarget(id: string | null, label?: string) {
    pathToId.value = id;
    pathToLabel.value = label || '';
    pathResult.value = null;
    pathError.value = '';
  }

  function setDepth(d: number) {
    depth.value = Math.min(Math.max(Math.floor(d) || 1, 1), 3);
  }

  function toggleRelType(rel: string) {
    const set = new Set(relTypes.value);
    if (set.has(rel)) {
      if (set.size <= 1) return;
      set.delete(rel);
    } else {
      set.add(rel);
    }
    const ordered = [...GRAPH_REL_CHIP_TYPES].filter((r) => set.has(r));
    for (const r of set) {
      if (!(GRAPH_REL_CHIP_TYPES as readonly string[]).includes(r)) ordered.push(r);
    }
    relTypes.value = ordered;
  }

  async function expand() {
    if (!centerId.value) {
      nodes.value = [];
      edges.value = [];
      error.value = '';
      return;
    }
    loading.value = true;
    error.value = '';
    try {
      const { data } = await graphApi.getGraph('ontology', {
        center: centerId.value,
        depth: depth.value,
        // Deeper hops need headroom — depth-1 hubs (cities) can fill 150 alone.
        limit: Math.min(80 + depth.value * 100, 400),
        relTypes: relTypes.value,
      });
      nodes.value = data.nodes || [];
      edges.value = data.edges || [];
    } catch (e: any) {
      nodes.value = [];
      edges.value = [];
      error.value = e?.response?.data?.message || e?.message || 'expand failed';
    } finally {
      loading.value = false;
    }
  }

  async function findPath() {
    if (!centerId.value || !pathToId.value) {
      pathError.value = 'need both ends';
      return;
    }
    pathBusy.value = true;
    pathError.value = '';
    try {
      const { data } = await graphApi.getGraphPath({
        from: centerId.value,
        to: pathToId.value,
        maxDepth: Math.max(depth.value + 2, 5),
        relTypes: relTypes.value,
      });
      pathResult.value = data;
      if (!data.found) {
        pathError.value = 'not found';
      }
    } catch (e: any) {
      pathResult.value = null;
      pathError.value = e?.response?.data?.message || e?.message || 'path failed';
    } finally {
      pathBusy.value = false;
    }
  }

  function clearPath() {
    pathResult.value = null;
    pathError.value = '';
  }

  return {
    open,
    centerId,
    centerLabel,
    depth,
    relTypes,
    nodes,
    edges,
    loading,
    error,
    pathToId,
    pathToLabel,
    pathResult,
    pathBusy,
    pathError,
    mapVisible,
    mapNodes,
    mapEdges,
    highlightIds,
    openPanel,
    close,
    setCenter,
    setPathTarget,
    setDepth,
    toggleRelType,
    expand,
    findPath,
    clearPath,
  };
});
