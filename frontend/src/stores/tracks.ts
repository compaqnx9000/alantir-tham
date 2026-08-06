import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as tracksApi from '@/api/tracks';
import type { Track, TrackPoint } from '@/types/track';

export const useTrackStore = defineStore('tracks', () => {
  const tracks = ref<Track[]>([]);
  const points = ref<Record<string, TrackPoint[]>>({});
  const loading = ref(false);
  const panelOpen = ref(false);

  async function fetchTracks() {
    loading.value = true;
    try {
      const { data } = await tracksApi.getActiveTracks();
      tracks.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function fetchPoints(trackId: string) {
    const { data } = await tracksApi.getTrackPoints(trackId);
    points.value[trackId] = data;
  }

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
