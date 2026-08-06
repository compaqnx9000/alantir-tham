<template>
  <VolcanoPopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    @close="selected = null"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import type { VolcanoFeature } from '@/types/volcano';
import { isViewerAlive } from '@/utils/cesium';
import VolcanoPopup from '@/components/VolcanoPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();

const selected = ref<VolcanoFeature | null>(null);
let points: VolcanoFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;

function formatDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Last 12 months — volcanic unrest is sparse vs floods. */
function buildGdacsUrl() {
  const to = new Date();
  const from = new Date();
  from.setFullYear(from.getFullYear() - 1);
  const params = new URLSearchParams({
    eventlist: 'VO',
    fromDate: formatDate(from),
    toDate: formatDate(to),
    alertlevel: 'Green;Orange;Red',
  });
  return `/gdacs/gdacsapi/api/events/geteventlist/SEARCH?${params.toString()}`;
}

async function ensureData() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(buildGdacsUrl());
    if (!res.ok) throw new Error(`Failed to load GDACS volcanoes (${res.status})`);
    const geo = await res.json();
    const features = (geo?.features || []) as any[];
    points = features
      .map((f, index) => {
        const coords = f?.geometry?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) return null;
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const p = f.properties || {};
        const eventid = Number(p.eventid);
        const alertscore = Number(p.alertscore);
        return {
          id: String(p.eventid ?? `volcano-${index}`),
          eventid: Number.isFinite(eventid) ? eventid : null,
          name: String(p.name || p.description || 'Volcano'),
          description: String(p.description || ''),
          alertlevel: String(p.alertlevel || 'Green'),
          alertscore: Number.isFinite(alertscore) ? alertscore : null,
          country: String(p.country || ''),
          iso3: String(p.iso3 || ''),
          glide: String(p.glide || ''),
          source: String(p.source || ''),
          fromdate: String(p.fromdate || ''),
          todate: String(p.todate || ''),
          severitytext: String(p.severitydata?.severitytext || ''),
          reportUrl: String(p.url?.report || ''),
          lat,
          lng,
        } as VolcanoFeature;
      })
      .filter(Boolean) as VolcanoFeature[];
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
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
  if (!isViewerAlive(props.viewer) || !points.length) return;
  clearPrimitives();

  const { color: css, pixelSize } = overlays.volcanoesSettings;
  const fill = C.Color.fromCssColorString(css).withAlpha(0.45);
  const outline = C.Color.fromCssColorString(css).withAlpha(0.95);
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 11));

  const collection = new C.PointPrimitiveCollection();
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: fill,
      outlineColor: outline,
      outlineWidth: 2,
      id: { overlayType: 'volcano', index: i },
    });
  }
  primitives = props.viewer.scene.primitives.add(collection);
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearPrimitives();
    points = [];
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
  if (!overlays.enabled.volcanoes || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'volcano') return;
  const point = points[id.index];
  if (point) selected.value = point;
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
  () => overlays.enabled.volcanoes,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.volcanoesSettingsRevision,
  () => {
    if (!overlays.enabled.volcanoes) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.volcanoes) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  selected.value = null;
  clearPrimitives();
  points = [];
});
</script>
