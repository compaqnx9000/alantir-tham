<template></template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/shipping-lanes.json');
const overlays = useOverlaysStore();

type LaneType = 'Major' | 'Middle' | 'Minor' | string;

const TYPE_STYLE: Record<string, { color: string; width: number }> = {
  Major: { color: '#f2c94c', width: 3 },
  Middle: { color: '#f2994a', width: 2.2 },
  Minor: { color: '#eb5757', width: 1.6 },
};

interface LaneFeature {
  type: LaneType;
  lines: number[][][];
}

let lanes: LaneFeature[] = [];
let loadPromise: Promise<void> | null = null;
let dataSource: any = null;
let loaded = false;
let appearanceRaf = 0;

function scheduleAppearance() {
  if (appearanceRaf) return;
  appearanceRaf = requestAnimationFrame(() => {
    appearanceRaf = 0;
    if (!overlays.enabled.shipping) return;
    if (dataSource) applyAppearance();
    else if (lanes.length) showLanes();
  });
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load shipping lanes (${res.status})`);
    const geo = await res.json();
    const features = (geo?.features || []) as any[];
    lanes = features
      .map((f) => {
        const geom = f?.geometry;
        if (!geom || geom.type !== 'MultiLineString') return null;
        const coords = geom.coordinates;
        if (!Array.isArray(coords)) return null;
        return {
          type: String(f?.properties?.Type || 'Minor') as LaneType,
          lines: coords as number[][][],
        } as LaneFeature;
      })
      .filter(Boolean) as LaneFeature[];
    loaded = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function styleFor(type: LaneType) {
  return TYPE_STYLE[type] || TYPE_STYLE.Minor;
}

function materialFor(type: LaneType) {
  const { color: css, opacity, colorByType } = overlays.shippingSettings;
  const alpha = Math.max(0.1, Math.min(1, (Number(opacity) || 95) / 100));
  if (colorByType === false) {
    return C.Color.fromCssColorString(css).withAlpha(alpha);
  }
  return C.Color.fromCssColorString(styleFor(type).color).withAlpha(alpha);
}

function clearLanes() {
  if (!isViewerAlive(props.viewer)) {
    dataSource = null;
    return;
  }
  if (dataSource) {
    try {
      props.viewer.dataSources.remove(dataSource, true);
    } catch {
      // ignore
    }
    dataSource = null;
  }
}

/** Update color/opacity in place — avoids rebuilding thousands of polylines while dragging. */
function applyAppearance() {
  if (!dataSource) return;
  const entities = dataSource.entities?.values;
  if (!entities?.length) return;
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    const poly = entity?.polyline;
    if (!poly) continue;
    const type = (entity.laneType as LaneType) || 'Minor';
    poly.material = materialFor(type);
  }
}

function showLanes() {
  if (!isViewerAlive(props.viewer) || !lanes.length) return;
  clearLanes();

  const ds = new C.CustomDataSource('shipping-lanes');
  for (const lane of lanes) {
    const style = styleFor(lane.type);
    const material = materialFor(lane.type);
    for (let i = 0; i < lane.lines.length; i++) {
      const line = lane.lines[i];
      if (!Array.isArray(line) || line.length < 2) continue;
      const flat: number[] = [];
      for (const pt of line) {
        const lng = Number(pt[0]);
        const lat = Number(pt[1]);
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
        flat.push(lng, lat);
      }
      if (flat.length < 4) continue;
      const entity = ds.entities.add({
        id: `shipping-${lane.type}-${i}`,
        polyline: {
          positions: C.Cartesian3.fromDegreesArray(flat),
          width: style.width,
          material,
          clampToGround: true,
          arcType: C.ArcType.GEODESIC,
        },
      });
      // CountryPickLayer skips clicks when picked.id.overlayType is set.
      entity.overlayType = 'shipping-lane';
      entity.laneType = lane.type;
    }
  }

  props.viewer.dataSources.add(ds);
  dataSource = ds;
}

async function syncLayer(on: boolean) {
  if (!on) {
    clearLanes();
    return;
  }
  try {
    await ensureData();
    showLanes();
  } catch (err) {
    console.warn(err);
  }
}

watch(
  () => overlays.enabled.shipping,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.shippingSettingsRevision,
  () => {
    if (!overlays.enabled.shipping) return;
    scheduleAppearance();
  }
);

watch(
  () => props.viewer,
  () => {
    if (overlays.enabled.shipping) syncLayer(true);
  }
);

onMounted(() => {
  if (overlays.enabled.shipping) syncLayer(true);
});

onUnmounted(() => {
  if (appearanceRaf) {
    cancelAnimationFrame(appearanceRaf);
    appearanceRaf = 0;
  }
  clearLanes();
  lanes = [];
  loaded = false;
});
</script>
