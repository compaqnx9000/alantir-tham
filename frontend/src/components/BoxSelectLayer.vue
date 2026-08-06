<template>
  <div v-if="rect" class="box-rect" :style="rectStyle" />
  <div v-if="hint" class="box-hint gotham-mono">{{ hint }}</div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import { searchObjects, seedObjectLinksBatch } from '@/api/objects';
import { useSelectionSetStore } from '@/stores/selectionSet';
import { useOverlaysStore } from '@/stores/overlays';
import { useI18n } from '@/composables/useI18n';
import { isViewerAlive } from '@/utils/cesium';
import {
  collectLayerHitsInScreenBox,
  mergeOntologyLists,
} from '@/utils/boxSelectSources';

const props = defineProps<{ viewer: any }>();
const selection = useSelectionSetStore();
const overlays = useOverlaysStore();
const { t } = useI18n();

const rect = ref<{ x: number; y: number; w: number; h: number } | null>(null);
const hint = ref('');
let handler: any = null;
let start: { x: number; y: number } | null = null;
let dragging = false;

const rectStyle = computed(() => {
  const r = rect.value;
  if (!r) return {};
  return {
    left: `${r.x}px`,
    top: `${r.y}px`,
    width: `${r.w}px`,
    height: `${r.h}px`,
  };
});

function setCameraLocked(locked: boolean) {
  const v = props.viewer;
  if (!isViewerAlive(v)) return;
  const c = v.scene.screenSpaceCameraController;
  c.enableRotate = !locked;
  c.enableTranslate = !locked;
  c.enableZoom = !locked;
  c.enableTilt = !locked;
  c.enableLook = !locked;
}

function canvasXY(e: { position?: any; endPosition?: any; startPosition?: any }) {
  const p = e.position || e.endPosition || e.startPosition;
  return { x: p.x as number, y: p.y as number };
}

function pickLonLat(viewer: any, x: number, y: number): { lon: number; lat: number } | null {
  const cartesian = viewer.camera.pickEllipsoid(
    new Cesium.Cartesian2(x, y),
    viewer.scene.globe.ellipsoid
  );
  if (!cartesian) return null;
  const carto = Cesium.Cartographic.fromCartesian(cartesian);
  return {
    lon: Cesium.Math.toDegrees(carto.longitude),
    lat: Cesium.Math.toDegrees(carto.latitude),
  };
}

async function commitBox(x0: number, y0: number, x1: number, y1: number) {
  const viewer = props.viewer;
  if (!isViewerAlive(viewer)) return;
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  if (maxX - minX < 8 || maxY - minY < 8) return;

  const screen = { minX, maxX, minY, maxY };

  const corners = [
    pickLonLat(viewer, minX, minY),
    pickLonLat(viewer, maxX, minY),
    pickLonLat(viewer, maxX, maxY),
    pickLonLat(viewer, minX, maxY),
  ].filter(Boolean) as { lon: number; lat: number }[];

  const bbox =
    corners.length >= 2
      ? {
          west: Math.min(...corners.map((c) => c.lon)),
          east: Math.max(...corners.map((c) => c.lon)),
          south: Math.min(...corners.map((c) => c.lat)),
          north: Math.max(...corners.map((c) => c.lat)),
        }
      : null;

  hint.value = t('boxSelect.searching');
  try {
    // 1) Screen-space hits on visible map layers (military bases / ports).
    //    These often are NOT in ontology until clicked — that was why box found 1 of 3.
    const layerHits = await collectLayerHitsInScreenBox({
      viewer,
      Cesium,
      screen,
      includeBases: overlays.isEnabled('bases'),
      includePorts: overlays.isEnabled('ports'),
      limit: 80,
    });

    // 2) Ontology geo search for vessels / already-ensured facilities / events.
    let dbHits: typeof layerHits = [];
    if (bbox) {
      const res = await searchObjects({ ...bbox, limit: 80 });
      dbHits = res.data?.data || [];
    }

    const items = mergeOntologyLists(layerHits, dbHits, 80);
    selection.setFromSearch(items, bbox);
    hint.value = t('boxSelect.found').replace('{n}', String(items.length));
    // Densify vicinity edges for a sample of the selection (non-blocking).
    const ids = items.map((x) => x.id).filter(Boolean).slice(0, 20);
    if (ids.length) {
      void seedObjectLinksBatch(ids, 20).catch(() => undefined);
    }
    window.setTimeout(() => {
      if (hint.value.includes(String(items.length))) hint.value = '';
    }, 2200);
  } catch {
    hint.value = t('boxSelect.failed');
  }
}

function attach(viewer: any) {
  detach();
  if (!isViewerAlive(viewer)) return;
  handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

  handler.setInputAction((e: any) => {
    if (!selection.boxMode) return;
    const { x, y } = canvasXY(e);
    start = { x, y };
    dragging = true;
    rect.value = { x, y, w: 0, h: 0 };
    setCameraLocked(true);
  }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

  handler.setInputAction((e: any) => {
    if (!dragging || !start) return;
    const { x, y } = canvasXY(e);
    rect.value = {
      x: Math.min(start.x, x),
      y: Math.min(start.y, y),
      w: Math.abs(x - start.x),
      h: Math.abs(y - start.y),
    };
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

  handler.setInputAction((e: any) => {
    if (!dragging || !start) return;
    const { x, y } = canvasXY(e);
    const sx = start.x;
    const sy = start.y;
    dragging = false;
    start = null;
    rect.value = null;
    setCameraLocked(false);
    void commitBox(sx, sy, x, y);
  }, Cesium.ScreenSpaceEventType.LEFT_UP);
}

function detach() {
  if (handler && !handler.isDestroyed?.()) {
    handler.destroy();
  }
  handler = null;
  dragging = false;
  start = null;
  rect.value = null;
  setCameraLocked(false);
}

watch(
  () => selection.boxMode,
  (on) => {
    hint.value = on ? t('boxSelect.hint') : '';
    if (!on) {
      dragging = false;
      start = null;
      rect.value = null;
      setCameraLocked(false);
    }
  }
);

watch(
  () => props.viewer,
  (v) => {
    if (v) attach(v);
    else detach();
  },
  { immediate: true }
);

onMounted(() => {
  if (props.viewer) attach(props.viewer);
});

onBeforeUnmount(() => {
  detach();
});
</script>

<style scoped>
.box-rect {
  position: absolute;
  z-index: 35;
  border: 1px solid rgba(0, 255, 157, 0.85);
  background: rgba(0, 255, 157, 0.12);
  pointer-events: none;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35) inset;
}

.box-hint {
  position: absolute;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  z-index: 36;
  padding: 0.35rem 0.75rem;
  border: 1px solid rgba(0, 255, 157, 0.35);
  border-radius: 4px;
  background: rgba(10, 12, 16, 0.9);
  color: #00ff9d;
  font-size: 11px;
  letter-spacing: 0.06em;
  pointer-events: none;
}
</style>
