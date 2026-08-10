<template>
  <div v-if="false"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';
import { findCountryAt, type CountryFeature, type CountryHit } from '@/utils/countryPick';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';

const props = withDefaults(
  defineProps<{
    viewer: any;
    /** When false, globe clicks do not select countries (default off). */
    enabled?: boolean;
  }>(),
  { enabled: false }
);
const emit = defineEmits<{
  (e: 'select', country: CountryHit | null): void;
}>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/countries-simplified.geojson');
const HIGHLIGHT_STROKE = '#7CFF6B';

let features: CountryFeature[] = [];
let handler: any = null;
let highlightSource: any = null;
let loading: Promise<void> | null = null;

async function ensureLoaded() {
  if (features.length) return;
  if (loading) return loading;
  loading = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load countries GeoJSON (${res.status})`);
    const geo = await res.json();
    features = ((geo.features || []) as CountryFeature[]).filter((f) => f?.geometry);
  })();
  try {
    await loading;
  } finally {
    loading = null;
  }
}

function ringToCartesian(ring: number[][]): any[] | null {
  if (!ring || ring.length < 2) return null;
  const positions: any[] = [];
  let lastLon = Number.NaN;
  let lastLat = Number.NaN;
  for (const c of ring) {
    if (!c || c.length < 2) continue;
    const lon = Number(c[0]);
    const lat = Number(c[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    if (lon === lastLon && lat === lastLat) continue;
    if (Number.isFinite(lastLon) && Math.abs(lon - lastLon) > 170) return null;
    positions.push(C.Cartesian3.fromDegrees(lon, lat, 0));
    lastLon = lon;
    lastLat = lat;
  }
  if (positions.length < 2) return null;
  return positions;
}

async function clearHighlight() {
  if (!isViewerAlive(props.viewer)) {
    highlightSource = null;
    return;
  }
  if (highlightSource) {
    try {
      await props.viewer.dataSources.remove(highlightSource, true);
    } catch {
      // ignore
    }
    highlightSource = null;
  }
}

async function highlightCountry(hit: CountryHit) {
  if (!isViewerAlive(props.viewer)) return;
  await clearHighlight();

  highlightSource = new C.CustomDataSource(`country-highlight:${hit.iso2 || hit.name}`);

  const g = hit.feature.geometry;
  const polys: number[][][][] =
    g.type === 'Polygon'
      ? [g.coordinates as number[][][]]
      : (g.coordinates as number[][][][]);

  polys.forEach((poly, pIdx) => {
    const exterior = poly?.[0];
    if (!exterior?.length) return;
    const positions = ringToCartesian(exterior);
    if (!positions || positions.length < 2) return;

    highlightSource.entities.add({
      id: `hl-line:${hit.name}:${pIdx}`,
      polyline: {
        positions,
        width: 2.5,
        material: C.Color.fromCssColorString(HIGHLIGHT_STROKE),
        clampToGround: false,
        arcType: C.ArcType.NONE,
      },
    });
  });

  await props.viewer.dataSources.add(highlightSource);
}

async function onLeftClick(click: { position: any }) {
  if (!props.enabled) return;
  if (!isViewerAlive(props.viewer)) return;

  const picked = props.viewer.scene.pick(click.position);
  if (picked?.id?.overlayType) {
    // Overlay markers (e.g. military bases) own this click.
    return;
  }

  const cartesian = props.viewer.camera.pickEllipsoid(
    click.position,
    props.viewer.scene.globe.ellipsoid
  );
  if (!cartesian) {
    await clearHighlight();
    emit('select', null);
    return;
  }

  const carto = C.Cartographic.fromCartesian(cartesian);
  const lon = C.Math.toDegrees(carto.longitude);
  const lat = C.Math.toDegrees(carto.latitude);

  try {
    await ensureLoaded();
  } catch (err) {
    console.warn('Country GeoJSON load failed:', err);
    return;
  }

  const hit = findCountryAt(lon, lat, features);
  if (!hit) {
    await clearHighlight();
    emit('select', null);
    return;
  }

  await highlightCountry(hit);
  emit('select', hit);
}

function bindHandler() {
  unbindHandler();
  if (!props.enabled) return;
  if (!isViewerAlive(props.viewer)) return;
  handler = new C.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  handler.setInputAction(onLeftClick, C.ScreenSpaceEventType.LEFT_CLICK);
}

function unbindHandler() {
  if (handler && !handler.isDestroyed?.()) {
    handler.destroy();
  }
  handler = null;
}

onMounted(() => {
  bindHandler();
  if (props.enabled) {
    ensureLoaded().catch((err) => console.warn(err));
  }
});

watch(
  () => props.viewer,
  () => {
    bindHandler();
  }
);

watch(
  () => props.enabled,
  async (on) => {
    if (on) {
      bindHandler();
      ensureLoaded().catch((err) => console.warn(err));
      return;
    }
    unbindHandler();
    await clearHighlight();
    emit('select', null);
  }
);

onUnmounted(() => {
  unbindHandler();
  clearHighlight();
  features = [];
});

defineExpose({
  clear: async () => {
    await clearHighlight();
    emit('select', null);
  },
});
</script>
