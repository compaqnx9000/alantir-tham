import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import {
  ensureDefaultInvestigation,
  getInvestigation,
  listInvestigations,
  pinObjectToInvestigation,
  unpinObjectFromInvestigation,
  createInvestigation,
  deleteInvestigation,
  updateInvestigation,
  investigateFromAlert as investigateFromAlertApi,
  type Investigation,
  type InvestigationObject,
  type InvestigateFromAlertResult,
} from '@/api/investigations';

export const useInvestigationStore = defineStore('investigation', () => {
  const active = ref<Investigation | null>(null);
  const objects = ref<InvestigationObject[]>([]);
  const list = ref<Investigation[]>([]);
  const open = ref(false);
  const loading = ref(false);
  const error = ref('');

  const count = computed(() => objects.value.length);
  const objectIds = computed(() => new Set(objects.value.map((o) => o.objectId)));

  async function ensureActive() {
    if (active.value?.id) return active.value;
    loading.value = true;
    error.value = '';
    try {
      const res = await ensureDefaultInvestigation();
      active.value = res.data?.data || null;
      if (active.value?.id) await refresh();
      return active.value;
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'Failed to load investigation';
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function refresh() {
    if (!active.value?.id) return;
    loading.value = true;
    try {
      const res = await getInvestigation(active.value.id);
      const data = res.data?.data;
      if (data) {
        active.value = data.investigation;
        objects.value = data.objects || [];
      }
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'Failed to refresh';
    } finally {
      loading.value = false;
    }
  }

  async function pin(objectId: string, note?: string) {
    const inv = await ensureActive();
    if (!inv?.id) return false;
    try {
      const res = await pinObjectToInvestigation(inv.id, { objectId, note });
      const data = res.data?.data;
      if (data) {
        active.value = data.investigation;
        objects.value = data.objects || [];
      }
      open.value = true;
      return true;
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'Pin failed';
      return false;
    }
  }

  async function unpin(objectId: string) {
    if (!active.value?.id) return false;
    try {
      const res = await unpinObjectFromInvestigation(active.value.id, objectId);
      const data = res.data?.data;
      if (data) {
        active.value = data.investigation;
        objects.value = data.objects || [];
      }
      return true;
    } catch {
      return false;
    }
  }

  async function createNew(title: string) {
    loading.value = true;
    try {
      const res = await createInvestigation({ title });
      active.value = res.data?.data || null;
      objects.value = [];
      open.value = true;
      await loadList();
      return active.value;
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'Create failed';
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function loadList() {
    try {
      const res = await listInvestigations(40);
      list.value = res.data?.data || [];
    } catch {
      list.value = [];
    }
  }

  async function switchTo(id: string) {
    if (!id) return null;
    loading.value = true;
    error.value = '';
    try {
      const res = await getInvestigation(id);
      const data = res.data?.data;
      if (data) {
        active.value = data.investigation;
        objects.value = data.objects || [];
      }
      open.value = true;
      return active.value;
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'Switch failed';
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function investigateFromAlert(
    alertId: string,
    opts?: { assignee?: string; userId?: string; ack?: boolean }
  ): Promise<InvestigateFromAlertResult | null> {
    loading.value = true;
    error.value = '';
    try {
      const res = await investigateFromAlertApi(alertId, opts);
      const data = res.data?.data;
      if (data) {
        active.value = data.investigation;
        objects.value = data.objects || [];
        open.value = true;
        await loadList();
      }
      return data || null;
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'Investigate failed';
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function remove(id?: string) {
    const targetId = id || active.value?.id;
    if (!targetId) return false;
    loading.value = true;
    error.value = '';
    try {
      await deleteInvestigation(targetId);
      const wasActive = active.value?.id === targetId;
      await loadList();
      if (wasActive) {
        active.value = null;
        objects.value = [];
        const next = list.value[0];
        if (next?.id) {
          await switchTo(next.id);
        } else {
          await ensureActive();
        }
      }
      return true;
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'Delete failed';
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function saveNotes(notes: string) {
    if (!active.value?.id) return false;
    error.value = '';
    try {
      const res = await updateInvestigation(active.value.id, { notes });
      const row = res.data?.data;
      if (row) {
        active.value = { ...active.value, ...row };
      } else if (active.value) {
        active.value = { ...active.value, notes };
      }
      return true;
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'Save notes failed';
      return false;
    }
  }

  async function saveMapState(mapState: Record<string, any>) {
    if (!active.value?.id) return false;
    error.value = '';
    try {
      const res = await updateInvestigation(active.value.id, { mapState });
      const row = res.data?.data;
      if (row) {
        active.value = { ...active.value, ...row };
      } else if (active.value) {
        active.value = { ...active.value, mapState };
      }
      return true;
    } catch (e: any) {
      error.value = e?.response?.data?.message || e?.message || 'Save map state failed';
      return false;
    }
  }

  function isPinned(objectId: string) {
    return objectIds.value.has(objectId);
  }

  function getPinNote(objectId: string) {
    return objects.value.find((o) => o.objectId === objectId)?.note || '';
  }

  /** Upsert evidence note on an already-pinned (or to-be-pinned) object. */
  async function updatePinNote(objectId: string, note: string) {
    return pin(objectId, note);
  }

  return {
    active,
    objects,
    list,
    open,
    loading,
    error,
    count,
    objectIds,
    ensureActive,
    refresh,
    pin,
    unpin,
    createNew,
    loadList,
    switchTo,
    investigateFromAlert,
    remove,
    saveNotes,
    saveMapState,
    isPinned,
    getPinNote,
    updatePinNote,
  };
});
