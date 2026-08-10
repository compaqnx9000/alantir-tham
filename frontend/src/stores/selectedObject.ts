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
  /** Fractional index for interpolated playback (0 .. n-1). */
  const trackIndexFloat = ref(0);
  const trackInterp = ref(true);
  const trackPlaying = ref(false);
  const trackLoading = ref(false);
  const trackError = ref('');
  /** Extra tracks for multi-object playback (investigation pins). */
  const peerTracks = ref<
    Array<{ objectId: string; name: string; points: TrackPoint[]; color: string }>
  >([]);
  let playTimer: number | undefined;
  let trackSeq = 0;

  const trackCursor = computed(() => {
    const pts = trackPoints.value;
    if (!pts.length) return null;
    if (!trackInterp.value) {
      const i = Math.min(Math.max(trackIndex.value, 0), pts.length - 1);
      return pts[i];
    }
    const f = Math.min(Math.max(trackIndexFloat.value, 0), pts.length - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(i0 + 1, pts.length - 1);
    const t = f - i0;
    const a = pts[i0];
    const b = pts[i1];
    if (i0 === i1 || t < 1e-6) return a;
    const t0 = new Date(a.observedAt).getTime();
    const t1 = new Date(b.observedAt).getTime();
    const ms = Number.isFinite(t0) && Number.isFinite(t1) ? t0 + (t1 - t0) * t : t0;
    return {
      ...a,
      id: `interp:${a.id}:${b.id}`,
      lat: a.lat + (b.lat - a.lat) * t,
      lng: a.lng + (b.lng - a.lng) * t,
      observedAt: Number.isFinite(ms) ? new Date(ms).toISOString() : a.observedAt,
      sog:
        a.sog != null && b.sog != null
          ? a.sog + (b.sog - a.sog) * t
          : a.sog ?? b.sog ?? null,
    } as TrackPoint;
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
    trackIndexFloat.value = 0;
    trackError.value = '';
    trackLoading.value = false;
    peerTracks.value = [];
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
    trackIndexFloat.value = trackIndex.value;
    trackError.value = '';
    // Don't leave the UI stuck if the follow-up /track request misbehaves.
    trackLoading.value = false;
  }

  function setTrackIndex(i: number, opts?: { fly?: boolean; syncClock?: boolean }) {
    const n = trackPoints.value.length;
    if (!n) {
      trackIndex.value = 0;
      trackIndexFloat.value = 0;
      return;
    }
    const clamped = Math.min(Math.max(i, 0), n - 1);
    trackIndexFloat.value = clamped;
    trackIndex.value = Math.min(Math.max(Math.floor(clamped), 0), n - 1);
    const p = trackCursor.value;
    if (p && opts?.syncClock !== false) {
      const ms = new Date(p.observedAt).getTime();
      if (Number.isFinite(ms)) {
        const clock = useMissionClockStore();
        const ageH = (Date.now() - ms) / 3600_000;
        if (ageH > clock.rangeHours) {
          clock.setRangeHours(Math.min(48, Math.max(1, Math.ceil(ageH) + 1)));
        }
        clock.setMissionTimeMs(ms);
      }
    }
    if (opts?.fly && p) {
      flyTo.value = { lat: p.lat, lng: p.lng };
    }
  }

  function stepTrack(delta: number) {
    const step = trackInterp.value && trackPlaying.value ? 0.25 : 1;
    setTrackIndex(trackIndexFloat.value + delta * step, { fly: !trackPlaying.value });
    if (trackPlaying.value && trackIndexFloat.value >= trackPoints.value.length - 1) {
      stopPlayback();
    }
  }

  function togglePlayback() {
    if (trackPlaying.value) {
      stopPlayback();
      return;
    }
    if (trackPoints.value.length < 2) return;
    if (trackIndexFloat.value >= trackPoints.value.length - 1) {
      trackIndexFloat.value = 0;
      trackIndex.value = 0;
    }
    trackPlaying.value = true;
    const interval = trackInterp.value ? 200 : 700;
    const step = trackInterp.value ? 0.2 : 1;
    playTimer = window.setInterval(() => {
      if (trackIndexFloat.value >= trackPoints.value.length - 1) {
        stopPlayback();
        return;
      }
      setTrackIndex(trackIndexFloat.value + step);
    }, interval);
  }

  async function loadPeerTracks(
    peers: Array<{ objectId: string; name?: string }>,
    colors = ['#5ec8c8', '#c45c4a', '#9b7bff', '#d4a017']
  ) {
    const clock = useMissionClockStore();
    const asOf = clock.isScrubbing ? clock.asOfIso : undefined;
    const rows: typeof peerTracks.value = [];
    let i = 0;
    for (const peer of peers.slice(0, 4)) {
      if (!peer.objectId || peer.objectId === trackObjectId.value) continue;
      try {
        const res = await getObjectTrack(peer.objectId, 300, asOf);
        const pts = res.data?.data?.points || [];
        if (pts.length >= 2) {
          rows.push({
            objectId: peer.objectId,
            name: peer.name || peer.objectId.slice(0, 8),
            points: pts,
            color: colors[i % colors.length],
          });
          i += 1;
        }
      } catch {
        /* skip */
      }
    }
    peerTracks.value = rows;
  }

  function clearPeerTracks() {
    peerTracks.value = [];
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
      trackIndexFloat.value = trackIndex.value;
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
    trackIndexFloat,
    trackInterp,
    trackPlaying,
    trackLoading,
    trackError,
    trackCursor,
    peerTracks,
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
    loadPeerTracks,
    clearPeerTracks,
    setTrackIndex,
    stepTrack,
    togglePlayback,
    stopPlayback,
  };
});
