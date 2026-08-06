import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import axios from 'axios';
import { findNearbyByObjectId, findNearbyObjects, type NearbyObject } from '@/api/objects';

export type GeoRadiusKm = 5 | 10 | 25 | 50;

/** Globe COP geo analysis: buffer ring + proximity results. */
export const useGeoAnalysisStore = defineStore('geoAnalysis', () => {
  const panelOpen = ref(false);
  const radiusKm = ref<GeoRadiusKm>(10);
  const typeFilter = ref('');
  const center = ref<{ lat: number; lng: number; objectId?: string; name?: string } | null>(
    null
  );
  const ringVisible = ref(false);
  const loading = ref(false);
  const error = ref('');
  const results = ref<NearbyObject[]>([]);

  let abort: AbortController | null = null;
  let runSeq = 0;

  const radiusMeters = computed(() => radiusKm.value * 1000);
  const count = computed(() => results.value.length);

  function openPanel() {
    panelOpen.value = true;
  }

  function closePanel() {
    panelOpen.value = false;
  }

  function setCenter(next: {
    lat: number;
    lng: number;
    objectId?: string;
    name?: string;
  } | null) {
    center.value = next;
  }

  function clearRing() {
    ringVisible.value = false;
  }

  function clearResults() {
    results.value = [];
    error.value = '';
  }

  function clearAll() {
    if (abort) {
      abort.abort();
      abort = null;
    }
    runSeq += 1;
    loading.value = false;
    clearResults();
    clearRing();
    center.value = null;
  }

  async function runProximity() {
    const c = center.value;
    if (!c) {
      error.value = 'no_center';
      return [];
    }

    if (abort) abort.abort();
    abort = new AbortController();
    const signal = abort.signal;
    const my = ++runSeq;

    loading.value = true;
    error.value = '';
    // Show ring immediately so UI feels responsive while query runs.
    ringVisible.value = true;

    try {
      const params = {
        radius: radiusMeters.value,
        type: typeFilter.value || undefined,
        limit: 40,
      };
      const config = { signal, timeout: 5000 };
      const res = c.objectId
        ? await findNearbyByObjectId(c.objectId, params, config)
        : await findNearbyObjects(
            {
              lat: c.lat,
              lng: c.lng,
              ...params,
            },
            config
          );
      if (my !== runSeq) return results.value;
      results.value = res.data?.data || [];
      return results.value;
    } catch (e: any) {
      if (my !== runSeq || axios.isCancel(e) || e?.code === 'ERR_CANCELED') {
        return results.value;
      }
      results.value = [];
      if (e?.code === 'ECONNABORTED' || /timeout/i.test(String(e?.message || ''))) {
        error.value = 'timeout';
      } else {
        error.value = e?.response?.data?.message || e?.message || 'failed';
      }
      return [];
    } finally {
      if (my === runSeq) {
        loading.value = false;
        abort = null;
      }
    }
  }

  return {
    panelOpen,
    radiusKm,
    typeFilter,
    center,
    ringVisible,
    loading,
    error,
    results,
    radiusMeters,
    count,
    openPanel,
    closePanel,
    setCenter,
    clearRing,
    clearResults,
    clearAll,
    runProximity,
  };
});
