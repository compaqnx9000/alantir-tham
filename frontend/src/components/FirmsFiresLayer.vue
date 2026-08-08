<template>
  <FirmsFirePopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    @close="selected = null"
    @open-object="() => openFireObject(selected)"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import {
  firmsConfidenceKey,
  firmsDayNightKey,
  firmsIntensityKey,
} from '@/stores/overlays';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useMissionClockStore } from '@/stores/missionClock';
import { ensureFireObject } from '@/api/objects';
import type { FirmsFireFeature } from '@/types/firmsFire';
import { firmsAcqMs, firmsAliasKey } from '@/types/firmsFire';
import { isViewerAlive } from '@/utils/cesium';
import { fetchFirmsPoints } from '@/utils/firmsData';
import FirmsFirePopup from '@/components/FirmsFirePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();
const selectedObject = useSelectedObjectStore();
const mission = useMissionClockStore();

const selected = ref<FirmsFireFeature | null>(null);
/** Full FIRMS catalog for this session. */
let points: FirmsFireFeature[] = [];
/** Currently drawn subset. */
let visible: FirmsFireFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let scrubTimer: number | undefined;
let dataReady = false;
/** Days window last fetched from FIRMS NRT. */
let loadedDays = 0;

function neededFirmsDays() {
  if (mission.isLive) return 1;
  return Math.min(10, Math.max(1, Math.ceil(mission.rangeHours / 24)));
}

function numOrNull(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function rebuildFacets() {
  const satellites = new Set<string>();
  for (const p of points) {
    const s = (p.satellite || '').trim();
    if (s) satellites.add(s);
  }
  overlays.setFirmsFacets({
    satellites: [...satellites].sort((a, b) => a.localeCompare(b)),
  });
}

async function openFireObject(fire?: FirmsFireFeature | null) {
  const f = fire || selected.value;
  if (!f) return;
  try {
    const res = await ensureFireObject({
      id: f.id,
      lat: f.lat,
      lng: f.lng,
      acqDate: f.acqDate,
      acqTime: f.acqTime,
      satellite: f.satellite,
      instrument: f.instrument,
      brightness: f.brightness,
      confidence: f.confidence,
      frp: f.frp,
      daynight: f.daynight,
      version: f.version,
    });
    const obj = res.data?.data?.object;
    if (obj?.id) {
      selectedObject.openById(obj.id, {
        title: obj.name || 'Active Fire',
        lat: obj.lat ?? f.lat,
        lng: obj.lng ?? f.lng,
      });
      return;
    }
  } catch (err) {
    console.warn('[firms] ensure ontology failed', err);
  }
  selectedObject.openByAlias('firms', f.id, {
    title: 'Active Fire',
    lat: f.lat,
    lng: f.lng,
  });
}

async function ensureData(force = false) {
  const days = neededFirmsDays();
  if (!force && dataReady && loadedDays >= days) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const { list } = await fetchFirmsPoints(days);
    points = list
      .map((p) => {
        const lat = Number(p.latitude ?? p.lat);
        const lng = Number(p.longitude ?? p.lng ?? p.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const acqDate = String(p.acq_date || '');
        const acqTime = String(p.acq_time ?? '');
        const satellite = String(p.satellite || '');
        return {
          id: firmsAliasKey({ lat, lng, acqDate, acqTime, satellite }),
          lat,
          lng,
          brightness: numOrNull(p.brightness),
          brightnessSecondary: numOrNull(p.brightness_secondary),
          scan: numOrNull(p.scan),
          track: numOrNull(p.track),
          acqDate,
          acqTime,
          satellite,
          instrument: String(p.instrument || ''),
          confidence: String(p.confidence ?? ''),
          version: String(p.version || ''),
          frp: numOrNull(p.frp),
          daynight: String(p.daynight || ''),
        } as FirmsFireFeature;
      })
      .filter(Boolean) as FirmsFireFeature[];
    loadedDays = days;
    rebuildFacets();
    dataReady = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function filterVisible(): FirmsFireFeature[] {
  const s = overlays.firmsSettings;
  const intensitySet = new Set(s.intensities);
  const satSet = new Set(s.satellites);
  const confSet = new Set(s.confidences);
  const dnSet = new Set(s.daynights);

  let list = points;
  if (!mission.isLive) {
    const asOf = mission.displayMs;
    list = list.filter((p) => {
      const t = firmsAcqMs(p.acqDate, p.acqTime);
      return t > 0 && t <= asOf;
    });
  }

  return list.filter((p) => {
    if (intensitySet.size && !intensitySet.has(firmsIntensityKey(p.frp))) return false;
    if (satSet.size && !satSet.has((p.satellite || '').trim())) return false;
    if (confSet.size) {
      const ck = firmsConfidenceKey(p.confidence);
      if (!ck || !confSet.has(ck)) return false;
    }
    if (dnSet.size) {
      const dk = firmsDayNightKey(p.daynight);
      if (!dk || !dnSet.has(dk)) return false;
    }
    return true;
  });
}

function clearPrimitives() {
  if (!isViewerAlive(props.viewer)) {
    primitives = null;
    return;
  }
  if (primitives) {
    try {
      props.viewer.scene.primitives.remove(primitives);
    } catch {
      // ignore
    }
    primitives = null;
  }
}

function showPrimitives() {
  if (!isViewerAlive(props.viewer)) return;
  clearPrimitives();
  visible = filterVisible();
  if (selected.value && !visible.some((p) => p.id === selected.value?.id)) {
    selected.value = null;
  }
  if (!visible.length) return;

  const { color: css, pixelSize } = overlays.firmsSettings;
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 6));
  const fill = C.Color.fromCssColorString(css).withAlpha(0.75);
  const outline = C.Color.fromCssColorString(css).withAlpha(0.95);

  const collection = new C.PointPrimitiveCollection();
  for (let i = 0; i < visible.length; i++) {
    const p = visible[i];
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: fill,
      outlineColor: outline,
      outlineWidth: 1,
      id: { overlayType: 'firms', index: i },
    });
  }
  primitives = props.viewer.scene.primitives.add(collection);
}

function scheduleRedraw() {
  if (scrubTimer != null) window.clearTimeout(scrubTimer);
  scrubTimer = window.setTimeout(() => {
    scrubTimer = undefined;
    if (!overlays.enabled.firms) return;
    showPrimitives();
  }, 200);
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearPrimitives();
    points = [];
    visible = [];
    dataReady = false;
    loadedDays = 0;
    return;
  }
  try {
    await ensureData();
    showPrimitives();
  } catch (err) {
    console.warn(err);
  }
}

function onLeftClick(click: any) {
  if (!overlays.enabled.firms || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'firms') return;
  const point = visible[id.index];
  if (!point) return;
  selected.value = point;
  // If object panel already open, switch to this target without requiring「打开对象」.
  if (selectedObject.open) void openFireObject(point);
}

function bindHandler() {
  unbindHandler();
  if (!isViewerAlive(props.viewer)) return;
  handler = new C.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  handler.setInputAction(onLeftClick, C.ScreenSpaceEventType.LEFT_CLICK);
}

function unbindHandler() {
  if (handler && !handler.isDestroyed?.()) handler.destroy();
  handler = null;
}

watch(
  () => overlays.enabled.firms,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.firmsSettingsRevision,
  () => {
    if (!overlays.enabled.firms || !dataReady) return;
    showPrimitives();
  }
);

watch(
  () => [mission.mode, mission.displayMs, mission.rangeHours] as const,
  async () => {
    if (!overlays.enabled.firms) return;
    if (mission.isScrubbing) {
      const need = neededFirmsDays();
      if (!dataReady || loadedDays < need) {
        try {
          await ensureData();
        } catch (err) {
          console.warn('[firms] scrub reload failed', err);
        }
      }
      scheduleRedraw();
    } else if (dataReady) {
      showPrimitives();
    }
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.firms) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  if (scrubTimer != null) window.clearTimeout(scrubTimer);
  unbindHandler();
  selected.value = null;
  clearPrimitives();
  points = [];
  visible = [];
  dataReady = false;
  loadedDays = 0;
});
</script>
