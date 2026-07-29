import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as areasApi from '@/api/areas';
import type { Area } from '@/types/geo';

export const useAreasStore = defineStore('areas', () => {
  const areas = ref<Area[]>([]);
  const loading = ref(false);

  async function fetchAreas() {
    loading.value = true;
    try {
      const { data } = await areasApi.getAreas();
      areas.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function createArea(payload: {
    name: string;
    type: string;
    coordinates: number[][];
    attributes?: Record<string, any>;
  }) {
    const { data } = await areasApi.createArea(payload);
    areas.value.unshift(data);
    return data;
  }

  async function removeArea(id: string) {
    await areasApi.deleteArea(id);
    areas.value = areas.value.filter((a) => a.id !== id);
  }

  return { areas, loading, fetchAreas, createArea, removeArea };
});
