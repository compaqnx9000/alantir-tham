import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import * as alertApi from '@/api/alerts';
import type { Alert } from '@/types/alert';
import { useMissionClockStore } from '@/stores/missionClock';

export const useAlertsStore = defineStore('alerts', () => {
  const alerts = ref<Alert[]>([]);
  const loading = ref(false);
  const panelOpen = ref(false);

  /** Alerts visible under current mission clock (created_at ≤ asOf when scrubbing). */
  const visibleAlerts = computed(() => {
    const clock = useMissionClockStore();
    if (clock.isLive) return alerts.value;
    const t = clock.displayMs;
    return alerts.value.filter((a) => {
      const c = new Date(a.created_at).getTime();
      return Number.isFinite(c) && c <= t;
    });
  });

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

  function openPanel() {
    panelOpen.value = true;
  }

  function closePanel() {
    panelOpen.value = false;
  }

  return {
    alerts,
    visibleAlerts,
    loading,
    panelOpen,
    fetch,
    ack,
    resolve,
    addAlert,
    openPanel,
    closePanel,
  };
});
