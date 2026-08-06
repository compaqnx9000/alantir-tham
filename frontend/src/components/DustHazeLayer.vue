<template>
  <DustHazePopup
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
import type { DustHazeFeature } from '@/types/dustHaze';
import { isViewerAlive } from '@/utils/cesium';
import { EONET_DUST_URL, mapEonetDustEvents } from '@/utils/eonetDust';
import DustHazePopup from '@/components/DustHazePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();

const selected = ref<DustHazeFeature | null>(null);
let points: DustHazeFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;

async function ensureData() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(EONET_DUST_URL);
    if (!res.ok) throw new Error(`Failed to load EONET dust/haze (${res.status})`);
    const raw = await res.json();
    points = mapEonetDustEvents(raw);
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

  const { color: css, pixelSize } = overlays.dustSettings;
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 11));
  const fill = C.Color.fromCssColorString(css).withAlpha(0.55);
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
      id: { overlayType: 'dust', index: i },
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
  if (!overlays.enabled.dust || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'dust') return;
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
  () => overlays.enabled.dust,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.dustSettingsRevision,
  () => {
    if (!overlays.enabled.dust) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.dust) syncLayer(true);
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
