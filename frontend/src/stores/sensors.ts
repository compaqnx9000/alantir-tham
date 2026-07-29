import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as sensorsApi from '@/api/sensors';
import type { Sensor } from '@/types/geo';

export const useSensorsStore = defineStore('sensors', () => {
  const sensors = ref<Sensor[]>([]);
  const loading = ref(false);

  async function fetchSensors() {
    loading.value = true;
    try {
      const { data } = await sensorsApi.getSensors();
      sensors.value = data;
    } finally {
      loading.value = false;
    }
  }

  return { sensors, loading, fetchSensors };
});
