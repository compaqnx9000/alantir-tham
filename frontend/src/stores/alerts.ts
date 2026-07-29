import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as alertApi from '@/api/alerts';
import type { Alert } from '@/types/alert';

export const useAlertsStore = defineStore('alerts', () => {
  const alerts = ref<Alert[]>([]);
  const loading = ref(false);

  async function fetch(status?: string) {
    loading.value = true;
    try {
      const { data } = await alertApi.getAlerts(status);
      alerts.value = data;
    } finally {
      loading.value = false;
    }
  }

  function updateStatus(id: string, status: string, fields: Partial<Alert> = {}) {
    const idx = alerts.value.findIndex((a) => a.id === id);
    if (idx >= 0) {
      alerts.value[idx] = { ...alerts.value[idx], status, ...fields };
    }
  }

  async function ack(id: string, ackedBy: string) {
    const { data } = await alertApi.ackAlert(id);
    updateStatus(id, 'ack', { acked_by: ackedBy, acked_at: data.acked_at });
  }

  async function resolve(id: string) {
    const { data } = await alertApi.resolveAlert(id);
    updateStatus(id, 'resolved', { resolved_at: data.resolved_at });
  }

  function addAlert(alert: Alert) {
    alerts.value.unshift(alert);
  }

  return { alerts, loading, fetch, ack, resolve, addAlert };
});
