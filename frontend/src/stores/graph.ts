import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as graphApi from '@/api/graph';
import type { GraphData } from '@/types/graph';

export const useGraphStore = defineStore('graph', () => {
  const graph = ref<GraphData>({ nodes: [], edges: [] });
  const context = ref<any>(null);
  const loading = ref(false);

  async function fetchGraph() {
    loading.value = true;
    try {
      const { data } = await graphApi.getGraph();
      graph.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function fetchContext(type: string, id: string) {
    const { data } = await graphApi.getContext(type, id);
    context.value = data;
  }

  return { graph, context, loading, fetchGraph, fetchContext };
});
