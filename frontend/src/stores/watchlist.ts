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
  const filterItemId = ref<string | null>(null);
  /** objectId → watching */
  const watchingByObject = ref<Record<string, boolean>>({});
  const watchingByArea = ref<Record<string, boolean>>({});
  const watchingByRule = ref<Record<string, boolean>>({});
  /** Live toast queue for subscribe push (in-app). */
  const toastHits = ref<WatchHit[]>([]);

  const itemCount = computed(() => items.value.length);
  const hitCount = computed(() => hits.value.length);
  const unreadCount = computed(
    () => hits.value.filter((h) => !h.readAt).length
  );

  function rebuildWatchMaps(list: WatchItem[]) {
    const obj: Record<string, boolean> = {};
    const area: Record<string, boolean> = {};
    const rule: Record<string, boolean> = {};
    for (const it of list) {
      if (it.targetType === 'object') obj[it.targetId] = true;
      else if (it.targetType === 'area') area[it.targetId] = true;
      else if (it.targetType === 'alert_rule') rule[it.targetId] = true;
    }
    watchingByObject.value = obj;
    watchingByArea.value = area;
    watchingByRule.value = rule;
  }

  async function refresh() {
    loading.value = true;
    error.value = '';
    try {
      const { data } = await api.listWatchItems();
      items.value = data?.data || [];
      rebuildWatchMaps(items.value);
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'load failed';
      items.value = [];
    } finally {
      loading.value = false;
    }
  }

  async function refreshHits(limit = 80) {
    hitsLoading.value = true;
    try {
      const { data } = await api.listWatchHits(limit, filterItemId.value);
      hits.value = data?.data || [];
    } catch {
      hits.value = [];
    } finally {
      hitsLoading.value = false;
    }
  }

  async function setFilterItem(id: string | null) {
    filterItemId.value = id;
    await refreshHits();
  }

  async function checkTarget(
    targetType: WatchTargetType,
    targetId: string
  ): Promise<boolean> {
    if (!targetId) return false;
    const map =
      targetType === 'object'
        ? watchingByObject
        : targetType === 'area'
          ? watchingByArea
          : watchingByRule;
    if (map.value[targetId]) return true;
    try {
      const { data } = await api.checkWatching(targetType, targetId);
      const on = Boolean(data?.data?.watching);
      map.value = { ...map.value, [targetId]: on };
      return on;
    } catch {
      return false;
    }
  }

  function isWatching(targetType: WatchTargetType, targetId: string | null | undefined) {
    if (!targetId) return false;
    if (targetType === 'object') return Boolean(watchingByObject.value[targetId]);
    if (targetType === 'area') return Boolean(watchingByArea.value[targetId]);
    return Boolean(watchingByRule.value[targetId]);
  }

  function isWatchingObject(objectId: string | null | undefined) {
    return isWatching('object', objectId);
  }

  async function checkObject(objectId: string): Promise<boolean> {
    return checkTarget('object', objectId);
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
      rebuildWatchMaps(items.value);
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
    rebuildWatchMaps(items.value);
    return true;
  }

  async function unwatchById(id: string): Promise<boolean> {
    await api.removeWatch(id);
    items.value = items.value.filter((i) => i.id !== id);
    rebuildWatchMaps(items.value);
    return true;
  }

  async function toggle(
    targetType: WatchTargetType,
    targetId: string,
    note?: string
  ): Promise<boolean> {
    if (isWatching(targetType, targetId)) {
      await unwatch(targetType, targetId);
      return false;
    }
    await watch(targetType, targetId, note);
    return true;
  }

  async function toggleObject(objectId: string, note?: string): Promise<boolean> {
    return toggle('object', objectId, note);
  }

  async function toggleArea(areaId: string, note?: string): Promise<boolean> {
    return toggle('area', areaId, note);
  }

  async function toggleRule(ruleId: string, note?: string): Promise<boolean> {
    return toggle('alert_rule', ruleId, note);
  }

  async function setNotify(id: string, notifyEnabled: boolean) {
    const { data } = await api.patchWatch(id, { notifyEnabled });
    const row = data?.data;
    if (row) {
      items.value = items.value.map((i) => (i.id === id ? row : i));
    }
  }

  async function setNotifyChannels(
    id: string,
    patch: { notifyWebhook?: string; notifyEmail?: string }
  ) {
    const { data } = await api.patchWatch(id, patch);
    const row = data?.data;
    if (row) {
      items.value = items.value.map((i) => (i.id === id ? row : i));
    }
  }

  async function markAllRead() {
    await api.markWatchHitsRead({
      all: true,
      watchItemId: filterItemId.value || undefined,
    });
    hits.value = hits.value.map((h) => ({
      ...h,
      readAt: h.readAt || new Date().toISOString(),
    }));
  }

  async function markHitRead(hitId: string) {
    await api.markWatchHitsRead({ hitIds: [hitId] });
    hits.value = hits.value.map((h) =>
      h.id === hitId ? { ...h, readAt: h.readAt || new Date().toISOString() } : h
    );
  }

  function addHit(hit: WatchHit) {
    const auth = useAuthStore();
    if (hit.userId && auth.user?.id && hit.userId !== auth.user.id) return;
    if (filterItemId.value && hit.watchItemId !== filterItemId.value) {
      // still toast, but don't prepend if filtered away
    } else {
      hits.value = [hit, ...hits.value.filter((h) => h.id !== hit.id)].slice(0, 120);
    }
    const item = items.value.find((i) => i.id === hit.watchItemId);
    if (item && item.notifyEnabled === false) return;
    toastHits.value = [hit, ...toastHits.value.filter((h) => h.id !== hit.id)].slice(
      0,
      6
    );
    if (item) {
      items.value = items.value.map((i) =>
        i.id === hit.watchItemId
          ? { ...i, lastHitAt: hit.createdAt }
          : i
      );
    }
  }

  function dismissToast(id: string) {
    toastHits.value = toastHits.value.filter((h) => h.id !== id);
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
    filterItemId,
    watchingByObject,
    watchingByArea,
    watchingByRule,
    toastHits,
    itemCount,
    hitCount,
    unreadCount,
    refresh,
    refreshHits,
    setFilterItem,
    checkTarget,
    checkObject,
    isWatching,
    isWatchingObject,
    watch,
    unwatch,
    unwatchById,
    toggle,
    toggleObject,
    toggleArea,
    toggleRule,
    setNotify,
    setNotifyChannels,
    markAllRead,
    markHitRead,
    addHit,
    dismissToast,
    openPanel,
    closePanel,
  };
});
