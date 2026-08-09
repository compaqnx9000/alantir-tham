import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import * as tracksApi from '@/api/tracks';
import type { Track, TrackPoint } from '@/types/track';
import { useMissionClockStore } from '@/stores/missionClock';

export const useTrackStore = defineStore('tracks', () => {
  const tracks = ref<Track[]>([]);
  const points = ref<Record<string, TrackPoint[]>>({});
  const loading = ref(false);
  const panelOpen = ref(false);
  let scrubFetchTimer: number | undefined;

  function asOfParam() {
    const clock = useMissionClockStore();
    return clock.isScrubbing ? clock.asOfIso : undefined;
  }

  async function fetchTracks() {
    loading.value = true;
    try {
      const { data } = await tracksApi.getActiveTracks(asOfParam());
      tracks.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function fetchPoints(trackId: string) {
    const { data } = await tracksApi.getTrackPoints(trackId, asOfParam());
    points.value[trackId] = data;
  }

  function scheduleScrubFetch() {
    if (scrubFetchTimer != null) window.clearTimeout(scrubFetchTimer);
    scrubFetchTimer = window.setTimeout(() => {
      scrubFetchTimer = undefined;
      if (!useMissionClockStore().isScrubbing) return;
      void fetchTracks();
    }, 350);
  }

  watch(
    () => useMissionClockStore().mode,
    (mode, prev) => {
      if (!prev || mode === prev) return;
      void fetchTracks();
    }
  );

  watch(
    () => useMissionClockStore().missionTimeMs,
    () => {
      if (!useMissionClockStore().isScrubbing) return;
      scheduleScrubFetch();
    }
  );

  function upsertTrack(track: Track) {
    const idx = tracks.value.findIndex((t) => t.id === track.id);
    if (idx >= 0) {
      tracks.value[idx] = track;
    } else {
      tracks.value.unshift(track);
    }
  }

  function openPanel() {
    panelOpen.value = true;
  }

  function closePanel() {
    panelOpen.value = false;
  }

  return {
    tracks,
    points,
    loading,
    panelOpen,
    fetchTracks,
    fetchPoints,
    upsertTrack,
    openPanel,
    closePanel,
  };
});
