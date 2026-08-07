<template>
  <StormPopup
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
import type { StormFeature } from '@/types/storm';
import { isViewerAlive } from '@/utils/cesium';
import StormPopup from '@/components/StormPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();

const selected = ref<StormFeature | null>(null);
let points: StormFeature[] = [];
let loadPromise: Promise<void> | null = null;
let billboards: any = null;
let handler: any = null;
let triangleIcon: HTMLCanvasElement | null = null;
let loaded = false;

/** White inverted triangle — tinted via billboard.color from settings. */
function getTriangleIcon() {
  if (triangleIcon) return triangleIcon;
  const canvas = document.createElement('canvas');
  canvas.width = 28;
  canvas.height = 28;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.beginPath();
  ctx.moveTo(14, 24);
  ctx.lineTo(3, 5);
  ctx.lineTo(25, 5);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  triangleIcon = canvas;
  return canvas;
}

function formatDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Last 6 weeks — shorter window reduces GDACS latency on cloud. */
function buildGdacsUrl() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 42);
  const params = new URLSearchParams({
    eventlist: 'TC',
    fromDate: formatDate(from),
    toDate: formatDate(to),
    alertlevel: 'Green;Orange;Red',
  });
  return `/gdacs/gdacsapi/api/events/geteventlist/SEARCH?${params.toString()}`;
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(buildGdacsUrl());
    if (!res.ok) throw new Error(`Failed to load GDACS storms (${res.status})`);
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
        const severity = Number(p.severitydata?.severity);
        return {
          id: String(p.eventid ?? `storm-${index}`),
          eventid: Number.isFinite(eventid) ? eventid : null,
          name: String(p.name || p.description || 'Tropical Cyclone'),
          eventname: String(p.eventname || ''),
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
          severity: Number.isFinite(severity) ? severity : null,
          severityunit: String(p.severitydata?.severityunit || ''),
          reportUrl: String(p.url?.report || ''),
          lat,
          lng,
        } as StormFeature;
      })
      .filter(Boolean) as StormFeature[];
    loaded = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function clearBillboards() {
  if (!isViewerAlive(props.viewer)) {
    billboards = null;
    return;
  }
  if (billboards) {
    try {
      props.viewer.scene.primitives.remove(billboards);
    } catch {
      // ignore
    }
    billboards = null;
  }
}

function showBillboards() {
  if (!isViewerAlive(props.viewer) || !points.length) return;
  clearBillboards();

  const { color: css, pixelSize } = overlays.stormsSettings;
  const size = Math.max(6, Math.min(28, Number(pixelSize) || 12));
  const tint = C.Color.fromCssColorString(css || '#e85d5d');
  const collection = new C.BillboardCollection({ scene: props.viewer.scene });
  const image = getTriangleIcon();

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      image,
      width: size,
      height: size,
      color: tint,
      verticalOrigin: C.VerticalOrigin.CENTER,
      horizontalOrigin: C.HorizontalOrigin.CENTER,
      id: { overlayType: 'storm', index: i },
    });
  }

  billboards = props.viewer.scene.primitives.add(collection);
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearBillboards();
    return;
  }
  try {
    await ensureData();
    showBillboards();
  } catch (err) {
    console.warn(err);
  }
}

function onLeftClick(click: any) {
  if (!overlays.enabled.storms || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'storm') return;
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
  () => overlays.enabled.storms,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.stormsSettingsRevision,
  () => {
    if (!overlays.enabled.storms || !loaded) return;
    showBillboards();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.storms) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  selected.value = null;
  clearBillboards();
  points = [];
  loaded = false;
});
</script>
