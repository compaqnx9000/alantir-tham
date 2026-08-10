<template>
  <EarthquakePopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    @close="selected = null"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import {
  quakeAlertKey,
  quakeDepthKey,
  quakeMagKey,
  useOverlaysStore,
} from '@/stores/overlays';
import { useMissionClockStore } from '@/stores/missionClock';
import type { EarthquakeFeature } from '@/types/earthquake';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';
import EarthquakePopup from '@/components/EarthquakePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/all_week.geojson');
const overlays = useOverlaysStore();
const mission = useMissionClockStore();

const selected = ref<EarthquakeFeature | null>(null);
/** Full catalog (unfiltered). */
let quakes: EarthquakeFeature[] = [];
/** Currently drawn subset (indices map to click ids). */
let visible: EarthquakeFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;
let scrubTimer: number | undefined;

function matchesSettings(q: EarthquakeFeature) {
  const s = overlays.quakesSettings;
  if (s.magnitudes.length && !s.magnitudes.includes(quakeMagKey(q.mag))) return false;
  if (s.depths.length && !s.depths.includes(quakeDepthKey(q.depthKm))) return false;
  if (s.alerts.length && !s.alerts.includes(quakeAlertKey(q.alert))) return false;
  return true;
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load earthquakes (${res.status})`);
    const geo = await res.json();
    const features = (geo.features || []) as any[];
    quakes = features
      .map((f, index) => {
        const coords = f?.geometry?.coordinates;
        if (!coords || coords.length < 2) return null;
        const lon = Number(coords[0]);
        const lat = Number(coords[1]);
        const depth = Number(coords[2] ?? 0);
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
        const p = f.properties || {};
        return {
          id: String(f.id || p.code || index),
          mag: Number(p.mag) || 0,
          place: String(p.place || ''),
          title: String(p.title || ''),
          time: Number(p.time) || 0,
          alert: p.alert ?? null,
          tsunami: Number(p.tsunami) || 0,
          felt: p.felt == null ? null : Number(p.felt),
          url: String(p.url || ''),
          lon,
          lat,
          depthKm: Number.isFinite(depth) ? depth : 0,
        } as EarthquakeFeature;
      })
      .filter(Boolean) as EarthquakeFeature[];
    loaded = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function filterVisible(): EarthquakeFeature[] {
  let list = quakes;
  if (!mission.isLive) {
    const asOf = mission.displayMs;
    list = quakes.filter((q) => q.time > 0 && q.time <= asOf);
  }
  return list.filter(matchesSettings);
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
  if (selected.value && !visible.some((q) => q.id === selected.value?.id)) {
    selected.value = null;
  }
  if (!visible.length) return;

  const { color: css, pixelSize } = overlays.quakesSettings;
  const fill = C.Color.fromCssColorString(css).withAlpha(0.12);
  const outline = C.Color.fromCssColorString(css).withAlpha(0.95);
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 10));

  const collection = new C.PointPrimitiveCollection();

  for (let i = 0; i < visible.length; i++) {
    const q = visible[i];
    collection.add({
      // Slight height avoids ellipsoid z-fighting; keep depth test so
      // far-side points do not project through the globe in 3D.
      position: C.Cartesian3.fromDegrees(q.lon, q.lat, 200),
      pixelSize: size,
      color: fill,
      outlineColor: outline,
      outlineWidth: 2,
      id: { overlayType: 'earthquake', index: i },
    });
  }

  primitives = props.viewer.scene.primitives.add(collection);
}

function scheduleRedraw() {
  if (scrubTimer != null) window.clearTimeout(scrubTimer);
  scrubTimer = window.setTimeout(() => {
    scrubTimer = undefined;
    if (!overlays.enabled.quakes) return;
    showPrimitives();
  }, 200);
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearPrimitives();
    visible = [];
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
  if (!overlays.enabled.quakes || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'earthquake') return;
  const quake = visible[id.index];
  if (quake) selected.value = quake;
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
  () => overlays.enabled.quakes,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.quakesSettingsRevision,
  () => {
    if (overlays.enabled.quakes) showPrimitives();
  }
);

watch(
  () => [mission.mode, mission.displayMs] as const,
  () => {
    if (!overlays.enabled.quakes || !loaded) return;
    if (mission.isScrubbing) scheduleRedraw();
    else showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.quakes) syncLayer(true);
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
  quakes = [];
  visible = [];
  loaded = false;
});
</script>
