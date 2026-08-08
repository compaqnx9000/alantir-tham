import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import * as alertApi from '@/api/alerts';
import type { Alert } from '@/types/alert';
import { useMissionClockStore } from '@/stores/missionClock';

export const useAlertsStore = defineStore('alerts', () => {
  const alerts = ref<Alert[]>([]);
  const loading = ref(false);
  const panelOpen = ref(false);
  let lastFetchStatus: string | undefined;
  let scrubFetchTimer: number | undefined;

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
    lastFetchStatus = status;
    try {
      const clock = useMissionClockStore();
      const before = clock.isScrubbing ? clock.asOfIso : undefined;
      const { data } = await alertApi.getAlerts(status, before);
      alerts.value = data;
    } finally {
      loading.value = false;
    }
  }

  function scheduleScrubFetch() {
    if (scrubFetchTimer != null) window.clearTimeout(scrubFetchTimer);
    scrubFetchTimer = window.setTimeout(() => {
      scrubFetchTimer = undefined;
      const clock = useMissionClockStore();
      if (!clock.isScrubbing) return;
      void fetch(lastFetchStatus);
    }, 350);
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
    const clock = useMissionClockStore();
    if (clock.isScrubbing) {
      const c = new Date(alert.created_at).getTime();
      if (Number.isFinite(c) && c > clock.displayMs) return;
    }
    alerts.value.unshift(alert);
  }

  function openPanel() {
    panelOpen.value = true;
  }

  function closePanel() {
    panelOpen.value = false;
  }

  watch(
    () => useMissionClockStore().mode,
    (mode, prev) => {
      if (!prev || mode === prev) return;
      void fetch(lastFetchStatus);
    }
  );

  watch(
    () => useMissionClockStore().missionTimeMs,
    () => {
      if (!useMissionClockStore().isScrubbing) return;
      scheduleScrubFetch();
    }
  );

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
