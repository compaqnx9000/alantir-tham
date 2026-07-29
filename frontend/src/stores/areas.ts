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

  return { areas, loading, fetchAreas };
});
