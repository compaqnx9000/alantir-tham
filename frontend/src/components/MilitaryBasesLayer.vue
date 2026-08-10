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
import { publicUrl } from '@/utils/publicUrl';
import {
  getMilitaryBaseSymbolCanvas,
  militaryBaseSymbolDims,
  militaryBaseSymbolKind,
  type MilitaryBaseSymbolKind,
} from '@/utils/militaryBaseSymbol';
import MilitaryBasePopup from '@/components/MilitaryBasePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/military-bases-full.json');
/** Billboard creates are expensive — batch so the UI stays responsive. */
const BUILD_CHUNK = 2000;

const overlays = useOverlaysStore();
const selectedObject = useSelectedObjectStore();

type BaseEntry = {
  base: MilitaryBase;
  kind: MilitaryBaseSymbolKind;
  position: any;
  billboard: any | null;
  /** Passes user filters (country / branch / type). */
  filterOn: boolean;
  /** Not occluded by Earth in 3D (horizon cull). */
  eyeOn: boolean;
};

const selected = ref<MilitaryBase | null>(null);
let entries: BaseEntry[] = [];
let byId = new Map<string, MilitaryBase>();
let loadPromise: Promise<void> | null = null;
let collection: any = null;
let handler: any = null;
let loaded = false;
let buildToken = 0;
let building = false;
let removeCullListener: (() => void) | null = null;
let cullRunning = false;
let cullDirty = false;
let cullCursor = 0;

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
    countries: uniqueSorted(entries.map((e) => e.base.country)),
    branches: uniqueSorted(entries.map((e) => e.base.branch)),
    types: uniqueSorted(entries.map((e) => e.base.facilityType)),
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

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function appearanceTint() {
  return C.Color.fromCssColorString(overlays.basesSettings.color).withAlpha(0.92);
}

function appearanceDims() {
  return militaryBaseSymbolDims(overlays.basesSettings.pixelSize);
}

/** Warm the 6 canvases once so the atlas stays shared. */
function warmSymbolImages() {
  const kinds: MilitaryBaseSymbolKind[] = [
    'land',
    'air',
    'naval',
    'nuclear',
    'sensor',
    'storage',
  ];
  for (const k of kinds) getMilitaryBaseSymbolCanvas(k);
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
    warmSymbolImages();
    entries = [];
    byId = new Map();
    for (let i = 0; i < raw.length; i++) {
      const b = raw[i];
      if (
        !b ||
        !Number.isFinite(b.lat) ||
        !Number.isFinite(b.lng) ||
        Math.abs(b.lat) > 90 ||
        Math.abs(b.lng) > 180
      ) {
        continue;
      }
      const base: MilitaryBase = { ...b, id: militaryBaseAliasKey(b) };
      const kind = militaryBaseSymbolKind({
        facilityType: base.facilityType,
        branch: base.branch,
      });
      entries.push({
        base,
        kind,
        // Height 0 on ellipsoid — billboards with depth test sit on the globe.
        position: C.Cartesian3.fromDegrees(base.lng, base.lat, 0),
        billboard: null,
        filterOn: true,
        eyeOn: true,
      });
      byId.set(String(base.id), base);
    }
    publishFacets();
    loaded = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function destroyCollection() {
  buildToken += 1;
  building = false;
  unbindCullListener();
  if (collection && isViewerAlive(props.viewer)) {
    try {
      props.viewer.scene.primitives.remove(collection);
    } catch {
      // ignore
    }
  }
  collection = null;
  for (let i = 0; i < entries.length; i++) {
    entries[i].billboard = null;
    entries[i].eyeOn = true;
  }
}

function syncBillboardShow(e: BaseEntry) {
  if (!e.billboard) return;
  e.billboard.show = e.filterOn && e.eyeOn;
}

function applyAppearance() {
  if (!collection) return;
  const tint = appearanceTint();
  const dims = appearanceDims();
  for (let i = 0; i < entries.length; i++) {
    const bb = entries[i].billboard;
    if (!bb) continue;
    bb.width = dims.w;
    bb.height = dims.h;
    bb.color = tint;
  }
}

function applyFilterVisibility() {
  if (!collection) return;
  let visible = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    e.filterOn = matchesFilter(e.base);
    syncBillboardShow(e);
    if (e.filterOn && e.eyeOn) visible += 1;
  }
  if (selected.value?.id && !matchesFilter(selected.value)) {
    selected.value = null;
  }
  if (import.meta.env.DEV) {
    console.debug(`[bases] filter visible ${visible}/${entries.length}`);
  }
}

/** Hide markers on the far side of the globe (billboards otherwise float in the sky). */
function runEyeCullSlice() {
  if (!overlays.enabled.bases || !collection || !isViewerAlive(props.viewer)) {
    cullRunning = false;
    cullDirty = false;
    cullCursor = 0;
    return;
  }

  cullDirty = false;
  const scene = props.viewer.scene;
  const in3d = scene.mode === C.SceneMode.SCENE3D;
  const occluder = in3d
    ? new C.EllipsoidalOccluder(C.Ellipsoid.WGS84, scene.camera.positionWC)
    : null;

  const slice = 2500;
  const end = Math.min(cullCursor + slice, entries.length);
  for (let i = cullCursor; i < end; i++) {
    const e = entries[i];
    e.eyeOn = !occluder || occluder.isPointVisible(e.position);
    syncBillboardShow(e);
  }
  cullCursor = end;

  if (cullCursor < entries.length) {
    requestAnimationFrame(runEyeCullSlice);
    return;
  }

  // Camera moved during pass — run again.
  if (cullDirty) {
    cullCursor = 0;
    requestAnimationFrame(runEyeCullSlice);
    return;
  }

  cullRunning = false;
  cullCursor = 0;
}

function queueEyeCull() {
  cullDirty = true;
  if (cullRunning) return;
  cullRunning = true;
  cullCursor = 0;
  requestAnimationFrame(runEyeCullSlice);
}

function bindCullListener() {
  unbindCullListener();
  if (!isViewerAlive(props.viewer)) return;
  const scene = props.viewer.scene;
  const onChanged = () => queueEyeCull();
  scene.camera.changed.addEventListener(onChanged);
  scene.morphComplete?.addEventListener?.(onChanged);
  removeCullListener = () => {
    try {
      scene.camera.changed.removeEventListener(onChanged);
      scene.morphComplete?.removeEventListener?.(onChanged);
    } catch {
      // ignore
    }
    removeCullListener = null;
  };
}

function unbindCullListener() {
  cullRunning = false;
  cullDirty = false;
  cullCursor = 0;
  removeCullListener?.();
  removeCullListener = null;
}

/**
 * Build billboards once (chunked). Later size/color/filter only patch in place.
 */
async function ensureBillboardsBuilt() {
  if (!isViewerAlive(props.viewer) || !entries.length) return;
  if (collection && !building) {
    collection.show = true;
    applyAppearance();
    applyFilterVisibility();
    return;
  }
  if (building) return;

  destroyCollection();
  building = true;
  const token = ++buildToken;
  warmSymbolImages();

  const tint = appearanceTint();
  const dims = appearanceDims();
  const col = new C.BillboardCollection();
  collection = props.viewer.scene.primitives.add(col);

  const t0 = performance.now();
  for (let i = 0; i < entries.length; ) {
    if (token !== buildToken || !isViewerAlive(props.viewer)) {
      building = false;
      return;
    }
    const end = Math.min(i + BUILD_CHUNK, entries.length);
    for (; i < end; i++) {
      const e = entries[i];
      e.filterOn = matchesFilter(e.base);
      e.eyeOn = true;
      e.billboard = col.add({
        position: e.position,
        image: getMilitaryBaseSymbolCanvas(e.kind),
        width: dims.w,
        height: dims.h,
        color: tint,
        show: e.filterOn,
        verticalOrigin: C.VerticalOrigin.CENTER,
        horizontalOrigin: C.HorizontalOrigin.CENTER,
        // 0 = always depth-test against the globe (Infinity made symbols float in the sky).
        disableDepthTestDistance: 0,
        id: { overlayType: 'military-base', baseId: e.base.id, symbolKind: e.kind },
      });
    }
    if (i < entries.length) await nextFrame();
  }

  building = false;
  if (token !== buildToken) return;

  // Mid-build size/color tweaks only hit already-created markers — sync once at end.
  applyAppearance();
  applyFilterVisibility();
  queueEyeCull();

  if (import.meta.env.DEV) {
    console.debug(
      `[bases] built ${entries.length} billboards in ${Math.round(performance.now() - t0)}ms`
    );
  }
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    unbindCullListener();
    if (collection) collection.show = false;
    return;
  }
  try {
    await ensureData();
    await ensureBillboardsBuilt();
    bindCullListener();
    queueEyeCull();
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
    void syncLayer(Boolean(on));
  },
  { immediate: true }
);

// Size / color: patch existing billboards (no rebuild).
watch(
  () => [overlays.basesSettings.color, overlays.basesSettings.pixelSize] as const,
  () => {
    if (overlays.enabled.bases) applyAppearance();
  }
);

// Filters: toggle show flags only.
watch(
  () =>
    [
      overlays.basesSettings.countries.join('\0'),
      overlays.basesSettings.branches.join('\0'),
      overlays.basesSettings.facilityTypes.join('\0'),
    ] as const,
  () => {
    if (overlays.enabled.bases) applyFilterVisibility();
  }
);

watch(
  () => props.viewer,
  () => {
    destroyCollection();
    bindHandler();
    if (overlays.enabled.bases) void syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  unbindCullListener();
  selected.value = null;
  destroyCollection();
  entries = [];
  byId = new Map();
  loaded = false;
});
</script>
