<template>
  <SnowIcePopup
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
import type { SnowIceFeature } from '@/types/snowIce';
import { isViewerAlive } from '@/utils/cesium';
import SnowIcePopup from '@/components/SnowIcePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL =
  'https://eonet.gsfc.nasa.gov/api/v3/events?category=snow,seaLakeIce&status=open&limit=200';
const overlays = useOverlaysStore();

const selected = ref<SnowIceFeature | null>(null);
let points: SnowIceFeature[] = [];
let loadPromise: Promise<void> | null = null;
let billboards: any = null;
let handler: any = null;
let triangleIcon: HTMLCanvasElement | null = null;

/** Inverted (point-down) white triangle for snow/ice markers. */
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
  ctx.fillStyle = '#f5f7fa';
  ctx.fill();
  ctx.strokeStyle = '#c8cdd4';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  triangleIcon = canvas;
  return canvas;
}

function twoMonthsAgoMs() {
  const d = new Date();
  d.setMonth(d.getMonth() - 2);
  return d.getTime();
}

function pickLatestGeometry(geoms: any[], minMs: number) {
  let best: any = null;
  let bestMs = -Infinity;
  for (const g of geoms) {
    if (!g || g.type !== 'Point' || !Array.isArray(g.coordinates)) continue;
    const t = Date.parse(String(g.date || ''));
    if (!Number.isFinite(t) || t < minMs) continue;
    if (t >= bestMs) {
      bestMs = t;
      best = g;
    }
  }
  return best;
}

async function ensureData() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load EONET snow/ice (${res.status})`);
    const raw = await res.json();
    const events = (raw?.events || []) as any[];
    const minMs = twoMonthsAgoMs();

    points = events
      .map((ev) => {
        const geom = pickLatestGeometry(ev.geometry || [], minMs);
        if (!geom) return null;
        const lng = Number(geom.coordinates[0]);
        const lat = Number(geom.coordinates[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const mag = Number(geom.magnitudeValue);
        const categories = Array.isArray(ev.categories)
          ? ev.categories.map((c: any) => String(c.title || c.id || '')).filter(Boolean)
          : [];
        const sources = Array.isArray(ev.sources)
          ? ev.sources.map((s: any) => String(s.id || '')).filter(Boolean)
          : [];
        const sourceUrl =
          Array.isArray(ev.sources) && ev.sources[0]?.url
            ? String(ev.sources[0].url)
            : '';
        return {
          id: String(ev.id || ''),
          title: String(ev.title || 'Snow / Ice'),
          description: ev.description == null ? '' : String(ev.description),
          categories,
          sources,
          sourceUrl,
          link: String(ev.link || ''),
          date: String(geom.date || ''),
          magnitudeValue: Number.isFinite(mag) ? mag : null,
          magnitudeUnit: String(geom.magnitudeUnit || ''),
          lat,
          lng,
        } as SnowIceFeature;
      })
      .filter(Boolean) as SnowIceFeature[];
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

  const { color: css, pixelSize } = overlays.snowSettings;
  const size = Math.max(6, Math.min(28, Number(pixelSize) || 18));
  const tint = C.Color.fromCssColorString(css);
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
      id: { overlayType: 'snow-ice', index: i },
    });
  }

  billboards = props.viewer.scene.primitives.add(collection);
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearBillboards();
    points = [];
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
  if (!overlays.enabled.snow || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'snow-ice') return;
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
  () => overlays.enabled.snow,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.snowSettingsRevision,
  () => {
    if (!overlays.enabled.snow) return;
    showBillboards();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.snow) syncLayer(true);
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
});
</script>
