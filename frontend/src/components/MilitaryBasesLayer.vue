<template>
  <MilitaryBasePopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    @close="selected = null"
    @open-object="() => openBaseObject(selected)"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { ensureMilitaryBaseObject } from '@/api/objects';
import type { MilitaryBase } from '@/types/militaryBase';
import { militaryBaseAliasKey } from '@/types/militaryBase';
import { isViewerAlive } from '@/utils/cesium';
import MilitaryBasePopup from '@/components/MilitaryBasePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = '/data/military-bases-full.json';
const overlays = useOverlaysStore();
const selectedObject = useSelectedObjectStore();

const selected = ref<MilitaryBase | null>(null);
let bases: MilitaryBase[] = [];
let byId = new Map<string, MilitaryBase>();
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;

function uniqueSorted(values: (string | undefined)[]) {
  const set = new Set<string>();
  for (const v of values) {
    const s = String(v || '').trim();
    if (s) set.add(s);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

function publishFacets() {
  overlays.setBasesFacets({
    countries: uniqueSorted(bases.map((b) => b.country)),
    branches: uniqueSorted(bases.map((b) => b.branch)),
    types: uniqueSorted(bases.map((b) => b.facilityType)),
  });
}

function matchesFilter(b: MilitaryBase) {
  const s = overlays.basesSettings;
  if (s.countries?.length) {
    const c = String(b.country || '').trim();
    if (!c || !s.countries.includes(c)) return false;
  }
  if (s.branches?.length) {
    const br = String(b.branch || '').trim();
    if (!br || !s.branches.includes(br)) return false;
  }
  if (s.facilityTypes?.length) {
    const ty = String(b.facilityType || '').trim();
    if (!ty || !s.facilityTypes.includes(ty)) return false;
  }
  return true;
}

async function openBaseObject(base?: MilitaryBase | null) {
  const b = base || selected.value;
  if (!b) return;
  const id = b.id || militaryBaseAliasKey(b);
  try {
    const res = await ensureMilitaryBaseObject({
      id,
      name: b.name,
      lat: b.lat,
      lng: b.lng,
      country: b.country,
      branch: b.branch,
      operator: b.operator,
      facilityType: b.facilityType,
      source: b.source,
    });
    const obj = res.data?.data;
    if (obj?.id) {
      selectedObject.openById(obj.id, {
        title: obj.name || b.name,
        lat: obj.lat ?? b.lat,
        lng: obj.lng ?? b.lng,
      });
      return;
    }
  } catch (err) {
    console.warn('[bases] ensure ontology failed', err);
  }
  selectedObject.openByAlias('milbase', id, {
    title: b.name,
    lat: b.lat,
    lng: b.lng,
  });
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load military bases (${res.status})`);
    const raw = (await res.json()) as MilitaryBase[];
    bases = raw
      .filter(
        (b) =>
          b &&
          Number.isFinite(b.lat) &&
          Number.isFinite(b.lng) &&
          Math.abs(b.lat) <= 90 &&
          Math.abs(b.lng) <= 180
      )
      .map((b) => ({
        ...b,
        id: militaryBaseAliasKey(b),
      }));
    byId = new Map(bases.map((b) => [String(b.id), b]));
    publishFacets();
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
  if (!isViewerAlive(props.viewer) || !bases.length) return;
  clearPrimitives();

  const { color: css, pixelSize } = overlays.basesSettings;
  const fill = C.Color.fromCssColorString(css).withAlpha(0.55);
  const outline = C.Color.fromCssColorString(css).withAlpha(0.95);
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 7));

  const collection = new C.PointPrimitiveCollection();
  let visible = 0;
  for (let i = 0; i < bases.length; i++) {
    const b = bases[i];
    if (!matchesFilter(b)) continue;
    visible += 1;
    collection.add({
      position: C.Cartesian3.fromDegrees(b.lng, b.lat, 200),
      pixelSize: size,
      color: fill,
      outlineColor: outline,
      outlineWidth: 1,
      id: { overlayType: 'military-base', baseId: b.id },
    });
  }

  primitives = props.viewer.scene.primitives.add(collection);

  if (selected.value?.id && !matchesFilter(selected.value)) {
    selected.value = null;
  }

  if (import.meta.env.DEV) {
    console.debug(`[bases] rendered ${visible}/${bases.length}`);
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
  if (!overlays.enabled.bases || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'military-base') return;
  const base = byId.get(String(id.baseId)) || null;
  if (!base) return;
  selected.value = base;
  // If object panel already open, switch to this target without requiring「打开对象」.
  if (selectedObject.open) void openBaseObject(base);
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
  () => overlays.enabled.bases,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.basesSettingsRevision,
  () => {
    if (overlays.enabled.bases) showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.bases) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  selected.value = null;
  clearPrimitives();
  bases = [];
  byId = new Map();
  loaded = false;
});
</script>
