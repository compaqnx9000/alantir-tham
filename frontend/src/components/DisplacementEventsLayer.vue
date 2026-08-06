<template>
  <DisplacementPopup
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
import type { DisplacementFeature } from '@/types/displacement';
import { isViewerAlive } from '@/utils/cesium';
import {
  displaceTypeKey,
  fetchDisplacementFeatures,
  styleForDisplacement,
} from '@/utils/displacementData';
import DisplacementPopup from '@/components/DisplacementPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();

const selected = ref<DisplacementFeature | null>(null);
let points: DisplacementFeature[] = [];
let visible: DisplacementFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;

function yearOf(p: DisplacementFeature): number | null {
  if (p.year != null && Number.isFinite(p.year)) return Math.round(p.year);
  const raw = (p.startDate || p.reportDate || '').slice(0, 4);
  const y = Number(raw);
  return Number.isFinite(y) ? y : null;
}

function rebuildFacets() {
  const countries = new Set<string>();
  const years = new Set<number>();
  for (const p of points) {
    const c = (p.country || '').trim();
    if (c) countries.add(c);
    const y = yearOf(p);
    if (y != null) years.add(y);
  }
  overlays.setDisplaceFacets({
    countries: [...countries].sort((a, b) => a.localeCompare(b)),
    years: [...years].sort((a, b) => b - a),
  });
}

function filterVisible(): DisplacementFeature[] {
  const s = overlays.displaceSettings;
  const typeSet = new Set(s.types);
  const countrySet = new Set(s.countries);
  const yearSet = new Set(s.years);

  return points.filter((p) => {
    if (typeSet.size && !typeSet.has(displaceTypeKey(p.displacementType))) return false;
    if (countrySet.size && !countrySet.has((p.country || '').trim())) return false;
    if (yearSet.size) {
      const y = yearOf(p);
      if (y == null || !yearSet.has(y)) return false;
    }
    return true;
  });
}

async function ensureData() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const { list } = await fetchDisplacementFeatures();
    points = list;
    rebuildFacets();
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
  if (!isViewerAlive(props.viewer)) return;
  clearPrimitives();
  visible = filterVisible();
  if (selected.value && !visible.some((p) => p.id === selected.value?.id)) {
    selected.value = null;
  }
  if (!visible.length) return;

  const s = overlays.displaceSettings;
  const size = Math.max(3, Math.min(18, Number(s.pixelSize) || 11));
  const solid = !s.colorByType
    ? C.Color.fromCssColorString(s.color).withAlpha(0.5)
    : null;
  const solidOutline = !s.colorByType
    ? C.Color.fromCssColorString(s.color).withAlpha(0.95)
    : null;

  const collection = new C.PointPrimitiveCollection();
  for (let i = 0; i < visible.length; i++) {
    const p = visible[i];
    const style = styleForDisplacement(p.displacementType, p.figure);
    const fill = solid ?? C.Color.fromCssColorString(style.fill).withAlpha(0.5);
    const outline =
      solidOutline ?? C.Color.fromCssColorString(style.outline).withAlpha(0.95);
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: fill,
      outlineColor: outline,
      outlineWidth: 2,
      id: { overlayType: 'displace', index: i },
    });
  }
  primitives = props.viewer.scene.primitives.add(collection);
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearPrimitives();
    points = [];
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
  if (!overlays.enabled.displace || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'displace') return;
  const point = visible[id.index];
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
  () => overlays.enabled.displace,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.displaceSettingsRevision,
  () => {
    if (!overlays.enabled.displace) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.displace) syncLayer(true);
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
  visible = [];
});
</script>
