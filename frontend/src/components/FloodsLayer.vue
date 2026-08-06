<template>
  <FloodPopup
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
import type { FloodFeature } from '@/types/flood';
import { isViewerAlive } from '@/utils/cesium';
import FloodPopup from '@/components/FloodPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();

const selected = ref<FloodFeature | null>(null);
let points: FloodFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;

function formatDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Last 2 months relative to now (inclusive of today). */
function buildGdacsUrl() {
  const to = new Date();
  const from = new Date();
  from.setMonth(from.getMonth() - 2);
  const params = new URLSearchParams({
    eventlist: 'FL',
    fromDate: formatDate(from),
    toDate: formatDate(to),
    alertlevel: 'Green;Orange;Red',
  });
  // Proxied via vite `/gdacs` (GDACS has no CORS).
  return `/gdacs/gdacsapi/api/events/geteventlist/SEARCH?${params.toString()}`;
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(buildGdacsUrl());
    if (!res.ok) throw new Error(`Failed to load GDACS floods (${res.status})`);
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
          id: String(p.eventid ?? `flood-${index}`),
          eventid: Number.isFinite(eventid) ? eventid : null,
          name: String(p.name || p.description || 'Flood'),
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
        } as FloodFeature;
      })
      .filter(Boolean) as FloodFeature[];
    loaded = true;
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

  const { color: css, pixelSize } = overlays.floodsSettings;
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 10));
  const fill = C.Color.fromCssColorString(css).withAlpha(0.4);
  const outline = C.Color.fromCssColorString(css);

  const collection = new C.PointPrimitiveCollection();
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: fill,
      outlineColor: outline,
      outlineWidth: 2,
      id: { overlayType: 'flood', index: i },
    });
  }
  primitives = props.viewer.scene.primitives.add(collection);
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearPrimitives();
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
  if (!overlays.enabled.floods || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'flood') return;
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
  () => overlays.enabled.floods,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.floodsSettingsRevision,
  () => {
    if (!overlays.enabled.floods || !loaded) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.floods) syncLayer(true);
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
  loaded = false;
});
</script>
