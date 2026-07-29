import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as satellitesApi from '@/api/satellites';
import type { Satellite, SatellitePosition } from '@/types/satellite';

export const useSatelliteStore = defineStore('satellites', () => {
  const satellites = ref<Satellite[]>([]);
  const orbits = ref<Record<string, SatellitePosition[]>>({});
  const positions = ref<Record<string, SatellitePosition>>({});
  const loading = ref(false);

  async function fetchSatellites() {
    loading.value = true;
    try {
      const { data } = await satellitesApi.getSatellites();
      satellites.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function fetchOrbit(satelliteId: string) {
    const { data } = await satellitesApi.getOrbitPoints(satelliteId, 90);
    orbits.value[satelliteId] = data;
  }

  function updatePosition(satelliteId: string, position: SatellitePosition) {
    positions.value[satelliteId] = position;
  }

  return {
    satellites,
    orbits,
    positions,
    loading,
    fetchSatellites,
    fetchOrbit,
    updatePosition,
  };
});
