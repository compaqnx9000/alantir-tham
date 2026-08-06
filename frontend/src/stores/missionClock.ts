import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

export type MissionClockMode = 'live' | 'scrub';

const DEFAULT_RANGE_HOURS = 6;

function formatUtcLabel(ms: number) {
  return 'UTC ' + new Date(ms).toISOString().replace('T', ' ').slice(0, 19);
}

export const useMissionClockStore = defineStore('missionClock', () => {
  const mode = ref<MissionClockMode>('live');
  /** Scrub target time (ms). Ignored while live (display uses wall clock). */
  const missionTimeMs = ref(Date.now());
  const rangeHours = ref(DEFAULT_RANGE_HOURS);
  /** Wall-clock tick so LIVE label updates every second. */
  const nowMs = ref(Date.now());
  /** Full scrubber panel — not always on the COP. */
  const panelOpen = ref(false);

  const isLive = computed(() => mode.value === 'live');
  const isScrubbing = computed(() => mode.value === 'scrub');

  const windowEndMs = computed(() =>
    mode.value === 'live' ? nowMs.value : Math.max(missionTimeMs.value, nowMs.value)
  );
  const windowStartMs = computed(
    () => windowEndMs.value - rangeHours.value * 3600_000
  );

  const displayMs = computed(() =>
    mode.value === 'live' ? nowMs.value : missionTimeMs.value
  );

  const displayLabel = computed(() => formatUtcLabel(displayMs.value));

  const asOfIso = computed(() => new Date(displayMs.value).toISOString());

  function tickWallClock() {
    // Only bump wall clock. Never write missionTimeMs while LIVE —
    // vessel layers watch that field and would clear/redraw every second.
    nowMs.value = Date.now();
  }

  function enterScrub() {
    mode.value = 'scrub';
    missionTimeMs.value = Date.now();
    panelOpen.value = true;
  }

  function goLive() {
    mode.value = 'live';
    missionTimeMs.value = Date.now();
    nowMs.value = Date.now();
  }

  function openPanel() {
    panelOpen.value = true;
  }

  function closePanel() {
    panelOpen.value = false;
  }

  function togglePanel() {
    panelOpen.value = !panelOpen.value;
  }

  function setMissionTimeMs(ms: number) {
    const lo = windowStartMs.value;
    const hi = Date.now();
    missionTimeMs.value = Math.min(hi, Math.max(lo, ms));
    if (mode.value !== 'scrub') mode.value = 'scrub';
  }

  /** Slider 0..1000 within current window. */
  function setSliderPermille(permille: number) {
    const t = Math.min(1000, Math.max(0, permille)) / 1000;
    const start = Date.now() - rangeHours.value * 3600_000;
    const end = Date.now();
    setMissionTimeMs(start + (end - start) * t);
  }

  const sliderPermille = computed(() => {
    const start = Date.now() - rangeHours.value * 3600_000;
    const end = Date.now();
    const span = Math.max(1, end - start);
    const t = (displayMs.value - start) / span;
    return Math.round(Math.min(1, Math.max(0, t)) * 1000);
  });

  function setRangeHours(h: number) {
    rangeHours.value = Math.min(48, Math.max(1, h));
    if (mode.value === 'scrub') {
      const lo = Date.now() - rangeHours.value * 3600_000;
      if (missionTimeMs.value < lo) missionTimeMs.value = lo;
    }
  }

  return {
    mode,
    missionTimeMs,
    rangeHours,
    nowMs,
    panelOpen,
    isLive,
    isScrubbing,
    windowStartMs,
    windowEndMs,
    displayMs,
    displayLabel,
    asOfIso,
    sliderPermille,
    tickWallClock,
    enterScrub,
    goLive,
    openPanel,
    closePanel,
    togglePanel,
    setMissionTimeMs,
    setSliderPermille,
    setRangeHours,
  };
});
