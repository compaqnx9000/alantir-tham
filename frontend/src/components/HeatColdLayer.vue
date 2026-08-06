<template>
  <HeatColdPopup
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
import type { HeatColdFeature } from '@/types/heatCold';
import { classifyHeatCold } from '@/types/heatCold';
import { isViewerAlive } from '@/utils/cesium';
import HeatColdPopup from '@/components/HeatColdPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const ALERTS_URL =
  'https://api.weather.gov/alerts/active?event=Excessive%20Heat%20Warning,Heat%20Advisory,Extreme%20Cold%20Warning,Wind%20Chill%20Warning,Wind%20Chill%20Advisory,Freeze%20Warning,Freeze%20Watch,Frost%20Advisory,Winter%20Storm%20Warning,Winter%20Storm%20Watch,Winter%20Weather%20Advisory,Ice%20Storm%20Warning,Blizzard%20Warning';

const overlays = useOverlaysStore();
const selected = ref<HeatColdFeature | null>(null);

let points: HeatColdFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
const zoneCentroidCache = new Map<string, { lng: number; lat: number } | null>();

const NWS_HEADERS = {
  Accept: 'application/geo+json',
};

function ringCentroid(ring: number[][]): { lng: number; lat: number } | null {
  if (!Array.isArray(ring) || ring.length < 3) return null;
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const x1 = Number(ring[i][0]);
    const y1 = Number(ring[i][1]);
    const x2 = Number(ring[i + 1][0]);
    const y2 = Number(ring[i + 1][1]);
    if (![x1, y1, x2, y2].every(Number.isFinite)) continue;
    const a = x1 * y2 - x2 * y1;
    area += a;
    cx += (x1 + x2) * a;
    cy += (y1 + y2) * a;
  }
  area *= 0.5;
  if (Math.abs(area) < 1e-12) {
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const pt of ring) {
      const lng = Number(pt[0]);
      const lat = Number(pt[1]);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
      sx += lng;
      sy += lat;
      n++;
    }
    if (!n) return null;
    return { lng: sx / n, lat: sy / n };
  }
  return { lng: cx / (6 * area), lat: cy / (6 * area) };
}

function geometryCentroid(geometry: any): { lng: number; lat: number } | null {
  if (!geometry) return null;
  if (geometry.type === 'Point') {
    const lng = Number(geometry.coordinates?.[0]);
    const lat = Number(geometry.coordinates?.[1]);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
    return { lng, lat };
  }
  if (geometry.type === 'Polygon') {
    return ringCentroid(geometry.coordinates?.[0] || []);
  }
  if (geometry.type === 'MultiPolygon') {
    return ringCentroid(geometry.coordinates?.[0]?.[0] || []);
  }
  return null;
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i]);
    }
  }
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () =>
    run()
  );
  await Promise.all(runners);
  return results;
}

async function resolveZoneCentroid(url: string) {
  if (zoneCentroidCache.has(url)) return zoneCentroidCache.get(url) || null;
  try {
    const res = await fetch(url, { headers: NWS_HEADERS });
    if (!res.ok) {
      zoneCentroidCache.set(url, null);
      return null;
    }
    const geo = await res.json();
    const c = geometryCentroid(geo.geometry);
    zoneCentroidCache.set(url, c);
    return c;
  } catch {
    zoneCentroidCache.set(url, null);
    return null;
  }
}

async function resolveAlertPosition(feature: any) {
  const direct = geometryCentroid(feature.geometry);
  if (direct) return direct;
  const zones: string[] = Array.isArray(feature.properties?.affectedZones)
    ? feature.properties.affectedZones
    : [];
  for (const zoneUrl of zones) {
    const c = await resolveZoneCentroid(String(zoneUrl));
    if (c) return c;
  }
  return null;
}

async function ensureData() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(ALERTS_URL, { headers: NWS_HEADERS });
    if (!res.ok) throw new Error(`Failed to load NWS heat/cold alerts (${res.status})`);
    const geo = await res.json();
    const features = (geo?.features || []) as any[];

    const resolved = await mapPool(features, 6, async (f) => {
      const pos = await resolveAlertPosition(f);
      if (!pos) return null;
      const p = f.properties || {};
      const event = String(p.event || 'Alert');
      return {
        id: String(p.id || f.id || ''),
        event,
        severity: String(p.severity || ''),
        certainty: String(p.certainty || ''),
        urgency: String(p.urgency || ''),
        areaDesc: String(p.areaDesc || ''),
        headline: String(p.headline || ''),
        description: String(p.description || ''),
        instruction: String(p.instruction || ''),
        senderName: String(p.senderName || ''),
        onset: String(p.onset || p.effective || ''),
        ends: String(p.ends || ''),
        expires: String(p.expires || ''),
        status: String(p.status || ''),
        web: String(p.web || 'https://www.weather.gov'),
        kind: classifyHeatCold(event),
        lat: pos.lat,
        lng: pos.lng,
      } as HeatColdFeature;
    });

    points = resolved.filter(Boolean) as HeatColdFeature[];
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

  const { color: css, pixelSize } = overlays.heatSettings;
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 12));
  const fill = C.Color.fromCssColorString(css).withAlpha(0.45);
  const outline = C.Color.fromCssColorString(css).withAlpha(0.95);

  const collection = new C.PointPrimitiveCollection();
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: fill,
      outlineColor: outline,
      outlineWidth: 2,
      id: { overlayType: 'heat-cold', index: i },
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
  if (!overlays.enabled.heat || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'heat-cold') return;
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
  () => overlays.enabled.heat,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.heatSettingsRevision,
  () => {
    if (!overlays.enabled.heat) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.heat) syncLayer(true);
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
