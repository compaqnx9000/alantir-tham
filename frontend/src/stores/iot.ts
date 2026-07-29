import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as iotApi from '@/api/iot';
import type { IotData } from '@/types/iot';

export const useIotStore = defineStore('iot', () => {
  const latest = ref<IotData[]>([]);
  const loading = ref(false);
  const connected = ref(false);

  async function fetchLatest(sensorId?: string, limit = 20) {
    loading.value = true;
    try {
      const { data } = await iotApi.getLatestIot(sensorId, limit);
      latest.value = data;
    } finally {
      loading.value = false;
    }
  }

  function addRealtime(data: IotData) {
    latest.value.unshift(data);
    if (latest.value.length > 100) {
      latest.value.pop();
    }
  }

  return { latest, loading, connected, fetchLatest, addRealtime };
});
