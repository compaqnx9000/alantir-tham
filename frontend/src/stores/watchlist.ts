import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import * as api from '@/api/watchlists';
import type { WatchHit, WatchItem, WatchTargetType } from '@/api/watchlists';
import { useAuthStore } from '@/stores/auth';

export const useWatchlistStore = defineStore('watchlist', () => {
  const items = ref<WatchItem[]>([]);
  const hits = ref<WatchHit[]>([]);
  const loading = ref(false);
  const hitsLoading = ref(false);
  const panelOpen = ref(false);
  const error = ref('');
  /** objectId → watching */
  const watchingByObject = ref<Record<string, boolean>>({});

  const itemCount = computed(() => items.value.length);
  const hitCount = computed(() => hits.value.length);

  async function refresh() {
    loading.value = true;
    error.value = '';
    try {
      const { data } = await api.listWatchItems();
      items.value = data?.data || [];
      const map: Record<string, boolean> = {};
      for (const it of items.value) {
        if (it.targetType === 'object') map[it.targetId] = true;
      }
      watchingByObject.value = map;
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'load failed';
      items.value = [];
    } finally {
      loading.value = false;
    }
  }

  async function refreshHits(limit = 60) {
    hitsLoading.value = true;
    try {
      const { data } = await api.listWatchHits(limit);
      hits.value = data?.data || [];
    } catch {
      hits.value = [];
    } finally {
      hitsLoading.value = false;
    }
  }

  async function checkObject(objectId: string): Promise<boolean> {
    if (!objectId) return false;
    if (watchingByObject.value[objectId]) return true;
    try {
      const { data } = await api.checkWatching('object', objectId);
      const on = Boolean(data?.data?.watching);
      watchingByObject.value = { ...watchingByObject.value, [objectId]: on };
      return on;
    } catch {
      return false;
    }
  }

  function isWatchingObject(objectId: string | null | undefined) {
    if (!objectId) return false;
    return Boolean(watchingByObject.value[objectId]);
  }

  async function watch(
    targetType: WatchTargetType,
    targetId: string,
    note?: string
  ): Promise<WatchItem | null> {
    const { data } = await api.addWatch({ targetType, targetId, note });
    const row = data?.data || null;
    if (row) {
      items.value = [row, ...items.value.filter((i) => i.id !== row.id)];
      if (targetType === 'object') {
        watchingByObject.value = { ...watchingByObject.value, [targetId]: true };
      }
    }
    return row;
  }

  async function unwatch(
    targetType: WatchTargetType,
    targetId: string
  ): Promise<boolean> {
    await api.removeWatchByTarget(targetType, targetId);
    items.value = items.value.filter(
      (i) => !(i.targetType === targetType && i.targetId === targetId)
    );
    if (targetType === 'object') {
      const next = { ...watchingByObject.value };
      delete next[targetId];
      watchingByObject.value = next;
    }
    return true;
  }

  async function unwatchById(id: string): Promise<boolean> {
    const row = items.value.find((i) => i.id === id);
    await api.removeWatch(id);
    items.value = items.value.filter((i) => i.id !== id);
    if (row?.targetType === 'object') {
      const next = { ...watchingByObject.value };
      delete next[row.targetId];
      watchingByObject.value = next;
    }
    return true;
  }

  async function toggleObject(objectId: string, note?: string): Promise<boolean> {
    if (isWatchingObject(objectId)) {
      await unwatch('object', objectId);
      return false;
    }
    await watch('object', objectId, note);
    return true;
  }

  function addHit(hit: WatchHit) {
    const auth = useAuthStore();
    if (hit.userId && auth.user?.id && hit.userId !== auth.user.id) return;
    hits.value = [hit, ...hits.value.filter((h) => h.id !== hit.id)].slice(0, 100);
  }

  function openPanel() {
    panelOpen.value = true;
    void refresh();
    void refreshHits();
  }

  function closePanel() {
    panelOpen.value = false;
  }

  return {
    items,
    hits,
    loading,
    hitsLoading,
    panelOpen,
    error,
    watchingByObject,
    itemCount,
    hitCount,
    refresh,
    refreshHits,
    checkObject,
    isWatchingObject,
    watch,
    unwatch,
    unwatchById,
    toggleObject,
    addHit,
    openPanel,
    closePanel,
  };
});
