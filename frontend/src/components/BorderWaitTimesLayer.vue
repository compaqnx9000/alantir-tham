<template>
  <BorderWaitPopup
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
import type { BorderWaitFeature } from '@/types/borderWait';
import { borderWaitBucket } from '@/types/borderWait';
import { isViewerAlive } from '@/utils/cesium';
import {
  BORDER_COORDS_URL,
  BWT_API_URL,
  buildBorderWaitFeatures,
  delayStyle,
} from '@/utils/borderWait';
import BorderWaitPopup from '@/components/BorderWaitPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();

const selected = ref<BorderWaitFeature | null>(null);
let points: BorderWaitFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;

function rebuildFacets() {
  const portStatuses = new Set<string>();
  const hours = new Set<string>();
  const passengerStatuses = new Set<string>();
  for (const p of points) {
    const ps = (p.portStatus || '').trim();
    if (ps) portStatuses.add(ps);
    const h = (p.hours || '').trim();
    if (h) hours.add(h);
    const pss = (p.passengerStatus || '').trim();
    if (pss) passengerStatuses.add(pss);
  }
  overlays.setBorderFacets({
    portStatuses: [...portStatuses].sort((a, b) => a.localeCompare(b)),
    hours: [...hours].sort((a, b) => a.localeCompare(b)),
    passengerStatuses: [...passengerStatuses].sort((a, b) => a.localeCompare(b)),
  });
}

function passesFilter(p: BorderWaitFeature): boolean {
  const s = overlays.borderSettings;
  if (s.portStatuses.length) {
    const ps = (p.portStatus || '').trim();
    if (!ps || !s.portStatuses.includes(ps)) return false;
  }
  if (s.hours.length) {
    const h = (p.hours || '').trim();
    if (!h || !s.hours.includes(h)) return false;
  }
  if (s.passengerWaits.length) {
    if (!s.passengerWaits.includes(borderWaitBucket(p.passengerDelayMin))) return false;
  }
  if (s.passengerStatuses.length) {
    const pss = (p.passengerStatus || '').trim();
    if (!pss || !s.passengerStatuses.includes(pss)) return false;
  }
  if (s.commercialWaits.length) {
    if (!s.commercialWaits.includes(borderWaitBucket(p.commercialDelayMin))) return false;
  }
  return true;
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const [waitRes, coordsRes] = await Promise.all([
      fetch(BWT_API_URL),
      fetch(BORDER_COORDS_URL),
    ]);
    if (!waitRes.ok) throw new Error(`Failed to load CBP wait times (${waitRes.status})`);
    if (!coordsRes.ok) throw new Error(`Failed to load border coords (${coordsRes.status})`);
    const waitRows = await waitRes.json();
    const coords = await coordsRes.json();
    points = buildBorderWaitFeatures(
      Array.isArray(waitRows) ? waitRows : [],
      Array.isArray(coords) ? coords : []
    );
    rebuildFacets();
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

  const size = Math.max(3, Math.min(18, Number(overlays.borderSettings.pixelSize) || 9));
  const collection = new C.PointPrimitiveCollection();
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!passesFilter(p)) continue;
    const style = delayStyle(p.delayMin, p.portStatus);
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: C.Color.fromCssColorString(style.fill).withAlpha(0.55),
      outlineColor: C.Color.fromCssColorString(style.outline),
      outlineWidth: 2,
      id: { overlayType: 'border-wait', index: i },
    });
  }
  primitives = props.viewer.scene.primitives.add(collection);

  if (selected.value && !passesFilter(selected.value)) {
    selected.value = null;
  }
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
  if (!overlays.enabled.border || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'border-wait') return;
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
  () => overlays.enabled.border,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.borderSettingsRevision,
  () => {
    if (!overlays.enabled.border || !loaded) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.border) syncLayer(true);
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
