import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { getObjectTrack, type TrackPoint } from '@/api/objects';
import { useRecentObjectsStore } from '@/stores/recentObjects';
import { useMissionClockStore } from '@/stores/missionClock';

/** Shared selection for ObjectPanel + search + vessel popup + W8 timeline. */
export const useSelectedObjectStore = defineStore('selectedObject', () => {
  const open = ref(false);
  const objectId = ref<string | null>(null);
  const aliasScheme = ref<string | null>(null);
  const aliasValue = ref<string | null>(null);
  const fallbackTitle = ref<string>('');
  const flyTo = ref<{ lat: number; lng: number } | null>(null);
  /** Bumps on every open request so dock can refocus even if the same object is already open. */
  const openNonce = ref(0);
  /** Stack of previous objects when drilling via links (back button). */
  const historyStack = ref<{ id: string; title: string }[]>([]);

  const trackObjectId = ref<string | null>(null);
  const trackPoints = ref<TrackPoint[]>([]);
  const trackIndex = ref(0);
  const trackPlaying = ref(false);
  const trackLoading = ref(false);
  const trackError = ref('');
  let playTimer: number | undefined;
  let trackSeq = 0;

  const trackCursor = computed(() => {
    const pts = trackPoints.value;
    if (!pts.length) return null;
    const i = Math.min(Math.max(trackIndex.value, 0), pts.length - 1);
    return pts[i];
  });

  const canGoBack = computed(() => historyStack.value.length > 0);

  function stopPlayback() {
    trackPlaying.value = false;
    if (playTimer != null) {
      window.clearInterval(playTimer);
      playTimer = undefined;
    }
  }

  function clearTrack() {
    trackSeq += 1;
    stopPlayback();
    trackObjectId.value = null;
    trackPoints.value = [];
    trackIndex.value = 0;
    trackError.value = '';
    trackLoading.value = false;
  }

  function close() {
    open.value = false;
    objectId.value = null;
    aliasScheme.value = null;
    aliasValue.value = null;
    fallbackTitle.value = '';
    flyTo.value = null;
    historyStack.value = [];
    clearTrack();
  }

  function openById(
    id: string,
    opts?: {
      title?: string;
      lat?: number | null;
      lng?: number | null;
      /** replace = clear history (default); push = drill-in; silent = after back pop */
      history?: 'replace' | 'push' | 'silent';
    }
  ) {
    const mode = opts?.history ?? 'replace';
    const nextId = String(id || '').trim();
    if (!nextId) return;

    if (mode === 'push' && objectId.value && objectId.value !== nextId) {
      historyStack.value.push({
        id: objectId.value,
        title: fallbackTitle.value || objectId.value.slice(0, 8),
      });
      if (historyStack.value.length > 30) historyStack.value.shift();
    } else if (mode === 'replace') {
      historyStack.value = [];
    }

    stopPlayback();
    objectId.value = nextId;
    aliasScheme.value = null;
    aliasValue.value = null;
    fallbackTitle.value = opts?.title || '';
    if (
      opts?.lat != null &&
      opts?.lng != null &&
      Number.isFinite(opts.lat) &&
      Number.isFinite(opts.lng)
    ) {
      flyTo.value = { lat: opts.lat, lng: opts.lng };
    } else {
      flyTo.value = null;
    }
    open.value = true;
    openNonce.value += 1;
    try {
      useRecentObjectsStore().push({
        id: nextId,
        title: opts?.title || nextId.slice(0, 8),
        lat: opts?.lat,
        lng: opts?.lng,
      });
    } catch {
      // ignore
    }
  }

  /** Drill into a linked object; keeps a back stack. */
  function navigateTo(
    id: string,
    opts?: { title?: string; lat?: number | null; lng?: number | null }
  ) {
    openById(id, { ...opts, history: 'push' });
  }

  function goBack() {
    const prev = historyStack.value.pop();
    if (!prev) return false;
    openById(prev.id, { title: prev.title, history: 'silent' });
    return true;
  }

  /** Keep back-stack label fresh once detail loads. */
  function setFallbackTitle(title: string) {
    if (title) fallbackTitle.value = title;
  }

  function openByAlias(
    scheme: string,
    value: string,
    opts?: { title?: string; lat?: number | null; lng?: number | null }
  ) {
    stopPlayback();
    historyStack.value = [];
    objectId.value = null;
    aliasScheme.value = scheme;
    aliasValue.value = value;
    fallbackTitle.value = opts?.title || value;
    if (
      opts?.lat != null &&
      opts?.lng != null &&
      Number.isFinite(opts.lat) &&
      Number.isFinite(opts.lng)
    ) {
      flyTo.value = { lat: opts.lat, lng: opts.lng };
    } else {
      flyTo.value = null;
    }
    open.value = true;
    openNonce.value += 1;
  }

  function clearFlyTo() {
    flyTo.value = null;
  }

  /** Immediate seed from object detail observations (avoids stuck "loading"). */
  function seedTrackFromObservations(
    id: string,
    observations: Array<{
      id: string;
      observedAt: string;
      lat: number | null;
      lng: number | null;
      source: string;
      payload?: Record<string, any>;
    }>
  ) {
    const pts: TrackPoint[] = [...observations]
      .filter((o) => o.lat != null && o.lng != null)
      .sort(
        (a, b) =>
          new Date(a.observedAt).getTime() - new Date(b.observedAt).getTime()
      )
      .map((o) => ({
        id: o.id,
        observedAt: o.observedAt,
        lat: Number(o.lat),
        lng: Number(o.lng),
        source: o.source || '',
        sog: o.payload?.sog ?? null,
        cog: o.payload?.cog ?? null,
        heading: o.payload?.heading ?? null,
      }));

    trackObjectId.value = id;
    trackPoints.value = pts;
    trackIndex.value = pts.length ? pts.length - 1 : 0;
    trackError.value = '';
    // Don't leave the UI stuck if the follow-up /track request misbehaves.
    trackLoading.value = false;
  }

  function setTrackIndex(i: number, opts?: { fly?: boolean }) {
    const n = trackPoints.value.length;
    if (!n) {
      trackIndex.value = 0;
      return;
    }
    trackIndex.value = Math.min(Math.max(Math.floor(i), 0), n - 1);
    if (opts?.fly) {
      const p = trackPoints.value[trackIndex.value];
      if (p) flyTo.value = { lat: p.lat, lng: p.lng };
    }
  }

  function stepTrack(delta: number) {
    setTrackIndex(trackIndex.value + delta, { fly: !trackPlaying.value });
    if (trackPlaying.value && trackIndex.value >= trackPoints.value.length - 1) {
      stopPlayback();
    }
  }

  function togglePlayback() {
    if (trackPlaying.value) {
      stopPlayback();
      return;
    }
    if (trackPoints.value.length < 2) return;
    if (trackIndex.value >= trackPoints.value.length - 1) {
      trackIndex.value = 0;
    }
    trackPlaying.value = true;
    playTimer = window.setInterval(() => {
      if (trackIndex.value >= trackPoints.value.length - 1) {
        stopPlayback();
        return;
      }
      setTrackIndex(trackIndex.value + 1);
    }, 700);
  }

  async function loadTrack(id: string) {
    if (!id) {
      clearTrack();
      return;
    }
    const seq = ++trackSeq;
    // Only show spinner when we have nothing to scrub yet.
    if (!trackPoints.value.length || trackObjectId.value !== id) {
      trackLoading.value = true;
    }
    trackError.value = '';
    stopPlayback();
    trackObjectId.value = id;
    try {
      const clock = useMissionClockStore();
      const asOf = clock.isScrubbing ? clock.asOfIso : undefined;
      const res = await getObjectTrack(id, 400, asOf);
      if (seq !== trackSeq) return;
      const pts = res.data?.data?.points || [];
      trackPoints.value = pts;
      trackIndex.value = pts.length ? pts.length - 1 : 0;
    } catch (err: any) {
      if (seq !== trackSeq) return;
      // Keep seeded points if API fails.
      if (!trackPoints.value.length) {
        trackError.value =
          err?.response?.data?.message || err?.message || 'Track load failed';
      }
    } finally {
      if (seq === trackSeq) trackLoading.value = false;
    }
  }

  return {
    open,
    objectId,
    aliasScheme,
    aliasValue,
    fallbackTitle,
    flyTo,
    openNonce,
    historyStack,
    canGoBack,
    trackObjectId,
    trackPoints,
    trackIndex,
    trackPlaying,
    trackLoading,
    trackError,
    trackCursor,
    close,
    openById,
    navigateTo,
    goBack,
    setFallbackTitle,
    openByAlias,
    clearFlyTo,
    clearTrack,
    seedTrackFromObservations,
    loadTrack,
    setTrackIndex,
    stepTrack,
    togglePlayback,
    stopPlayback,
  };
});
