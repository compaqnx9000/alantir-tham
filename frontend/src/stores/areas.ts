import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as areasApi from '@/api/areas';
import type { Area } from '@/types/geo';

export const useAreasStore = defineStore('areas', () => {
  const areas = ref<Area[]>([]);
  const loading = ref(false);
  const panelOpen = ref(false);
  /** Ops area id currently highlighted / framed on the globe. */
  const focusedAreaId = ref<string | null>(null);
  /** Bumped whenever focus changes so AreaLayer can re-fly. */
  const focusRevision = ref(0);

  async function fetchAreas() {
    loading.value = true;
    try {
      const { data } = await areasApi.getAreas();
      areas.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function ensureLoaded() {
    if (areas.value.length || loading.value) return;
    await fetchAreas();
  }

  async function createArea(payload: {
    name: string;
    type: string;
    coordinates: number[][];
    attributes?: Record<string, any>;
  }) {
    const { data } = await areasApi.createArea(payload);
    areas.value.unshift(data);
    return data;
  }

  async function updateArea(
    id: string,
    payload: {
      name?: string;
      type?: string;
      coordinates?: number[][];
      attributes?: Record<string, any>;
    }
  ) {
    const { data } = await areasApi.updateArea(id, payload);
    const idx = areas.value.findIndex((a) => a.id === id);
    if (idx >= 0) areas.value[idx] = data;
    else areas.value.unshift(data);
    // Refresh globe polygon if this area is currently focused.
    if (focusedAreaId.value === id) focusRevision.value += 1;
    return data;
  }

  async function removeArea(id: string) {
    await areasApi.deleteArea(id);
    areas.value = areas.value.filter((a) => a.id !== id);
    if (focusedAreaId.value === id) clearFocus();
  }

  function openPanel() {
    panelOpen.value = true;
  }

  function closePanel() {
    panelOpen.value = false;
  }

  /** Highlight polygon on globe and bump focusRevision (AreaLayer flies camera). */
  function focusArea(id: string | null) {
    const next = id ? String(id) : null;
    focusedAreaId.value = next;
    focusRevision.value += 1;
  }

  function clearFocus() {
    if (!focusedAreaId.value) return;
    focusedAreaId.value = null;
    focusRevision.value += 1;
  }

  function findById(id: string) {
    return areas.value.find((a) => a.id === id) || null;
  }

  return {
    areas,
    loading,
    panelOpen,
    focusedAreaId,
    focusRevision,
    fetchAreas,
    ensureLoaded,
    createArea,
    updateArea,
    removeArea,
    openPanel,
    closePanel,
    focusArea,
    clearFocus,
    findById,
  };
});
