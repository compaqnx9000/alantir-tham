<template>
  <NuclearFacilityPopup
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
import type { NuclearFacility } from '@/types/nuclearFacility';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';
import NuclearFacilityPopup from '@/components/NuclearFacilityPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/nuclear-facilities.json');
const overlays = useOverlaysStore();

const selected = ref<NuclearFacility | null>(null);
let sites: NuclearFacility[] = [];
let visible: NuclearFacility[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;

function rebuildFacets() {
  const countries = new Set<string>();
  const statuses = new Set<string>();
  const reactors = new Set<number>();
  for (const b of sites) {
    const c = (b.country || '').trim();
    if (c) countries.add(c);
    const s = (b.status || '').trim();
    if (s) statuses.add(s);
    const n = Number(b.reactors);
    if (Number.isFinite(n)) reactors.add(Math.round(n));
  }
  overlays.setNuclearFacets({
    countries: [...countries].sort((a, b) => a.localeCompare(b)),
    statuses: [...statuses].sort((a, b) => a.localeCompare(b)),
    reactors: [...reactors].sort((a, b) => a - b),
  });
}

function filterVisible(): NuclearFacility[] {
  const s = overlays.nuclearSettings;
  const countrySet = new Set(s.countries);
  const statusSet = new Set(s.statuses);
  const reactorSet = new Set(s.reactors);

  return sites.filter((b) => {
    if (countrySet.size && !countrySet.has((b.country || '').trim())) return false;
    if (statusSet.size && !statusSet.has((b.status || '').trim())) return false;
    if (reactorSet.size) {
      const n = Number(b.reactors);
      if (!Number.isFinite(n) || !reactorSet.has(Math.round(n))) return false;
    }
    return true;
  });
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load nuclear facilities (${res.status})`);
    const raw = (await res.json()) as NuclearFacility[];
    sites = raw.filter(
      (b) =>
        b &&
        Number.isFinite(b.lat) &&
        Number.isFinite(b.lng) &&
        Math.abs(b.lat) <= 90 &&
        Math.abs(b.lng) <= 180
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
  if (!isViewerAlive(props.viewer)) return;
  clearPrimitives();
  visible = filterVisible();
  if (selected.value && !visible.some((b) => b.id === selected.value?.id)) {
    selected.value = null;
  }
  if (!visible.length) return;

  const { color: css, pixelSize } = overlays.nuclearSettings;
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 8));
  const fill = C.Color.fromCssColorString(css).withAlpha(0.6);
  const outline = C.Color.fromCssColorString(css).withAlpha(0.95);

  const collection = new C.PointPrimitiveCollection();
  for (let i = 0; i < visible.length; i++) {
    const b = visible[i];
    collection.add({
      position: C.Cartesian3.fromDegrees(b.lng, b.lat, 200),
      pixelSize: size,
      color: fill,
      outlineColor: outline,
      outlineWidth: 1,
      id: { overlayType: 'nuclear', index: i },
    });
  }

  primitives = props.viewer.scene.primitives.add(collection);
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearPrimitives();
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
  if (!overlays.enabled.nuclear || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'nuclear') return;
  const site = visible[id.index];
  if (site) selected.value = site;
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
  () => overlays.enabled.nuclear,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.nuclearSettingsRevision,
  () => {
    if (!overlays.enabled.nuclear) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.nuclear) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  selected.value = null;
  clearPrimitives();
  sites = [];
  visible = [];
  loaded = false;
});
</script>
