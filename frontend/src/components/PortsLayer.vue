<template>
  <PortPopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    @close="selected = null"
    @open-object="() => openPortObject(selected)"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import {
  portHarborSizeKey,
  PORT_SIZE_COLORS,
  useOverlaysStore,
  type PortHarborSizeKey,
} from '@/stores/overlays';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { ensurePortObject } from '@/api/objects';
import type { PortFeature } from '@/types/port';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';
import { getPortSymbolCanvas, portSymbolDims } from '@/utils/portSymbol';
import PortPopup from '@/components/PortPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/ports.json');
const BUILD_CHUNK = 800;

const overlays = useOverlaysStore();
const selectedObject = useSelectedObjectStore();

type PortEntry = {
  port: PortFeature;
  sizeKey: PortHarborSizeKey | null;
  position: any;
  billboard: any | null;
  filterOn: boolean;
  eyeOn: boolean;
};

const selected = ref<PortFeature | null>(null);
let entries: PortEntry[] = [];
let byId = new Map<string, PortFeature>();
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

async function openPortObject(port?: PortFeature | null) {
  const p =
    port && typeof port === 'object' && 'id' in port && Number.isFinite(port.lat)
      ? port
      : selected.value;
  if (!p?.id) return;
  try {
    const res = await ensurePortObject(p);
    const obj = res.data?.data;
    if (obj?.id) {
      selectedObject.openById(obj.id, {
        title: obj.name || p.name,
        lat: obj.lat ?? p.lat,
        lng: obj.lng ?? p.lng,
      });
      return;
    }
  } catch (err) {
    console.warn('[ports] ensure ontology failed', err);
  }
  selectedObject.openByAlias('port', p.id, {
    title: p.name,
    lat: p.lat,
    lng: p.lng,
  });
}

function rebuildFacets() {
  const countries = new Set<string>();
  for (const e of entries) {
    const c = (e.port.country || '').trim();
    if (c) countries.add(c);
  }
  overlays.setPortsFacets({
    countries: [...countries].sort((a, b) => a.localeCompare(b)),
  });
}

function passesFilter(p: PortFeature): boolean {
  const s = overlays.portsSettings;
  if (s.sizes.length) {
    const sk = portHarborSizeKey(p.size);
    if (!sk || !s.sizes.includes(sk)) return false;
  }
  if (s.countries.length) {
    const c = (p.country || '').trim();
    if (!c || !s.countries.includes(c)) return false;
  }
  return true;
}

function colorForPort(p: PortFeature, sizeKey: PortHarborSizeKey | null): string {
  const s = overlays.portsSettings;
  if (!s.colorBySize) return s.color;
  return sizeKey ? PORT_SIZE_COLORS[sizeKey] : s.color;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function syncBillboardShow(e: PortEntry) {
  if (!e.billboard) return;
  e.billboard.show = e.filterOn && e.eyeOn;
}

function applyAppearance() {
  if (!collection) return;
  const pixelSize = overlays.portsSettings.pixelSize;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const bb = e.billboard;
    if (!bb) continue;
    const dims = portSymbolDims(pixelSize, e.sizeKey);
    bb.width = dims.w;
    bb.height = dims.h;
    bb.color = C.Color.fromCssColorString(colorForPort(e.port, e.sizeKey)).withAlpha(0.95);
  }
}

function applyFilterVisibility() {
  if (!collection) return;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    e.filterOn = passesFilter(e.port);
    syncBillboardShow(e);
  }
  if (selected.value && !passesFilter(selected.value)) {
    selected.value = null;
  }
}

function runEyeCullSlice() {
  if (!overlays.enabled.ports || !collection || !isViewerAlive(props.viewer)) {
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

  const slice = 1200;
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

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load ports (${res.status})`);
    const raw = await res.json();
    const list = (Array.isArray(raw) ? raw : raw.data || []) as any[];
    getPortSymbolCanvas();
    entries = [];
    byId = new Map();
    for (let index = 0; index < list.length; index++) {
      const p = list[index];
      const lat = Number(p.lat);
      const lng = Number(p.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const port: PortFeature = {
        id: String(p.id || `port-${index}`),
        name: String(p.name || '—'),
        country: String(p.country || ''),
        size: String(p.size || ''),
        sizeName: String(p.sizeName || ''),
        type: String(p.type || ''),
        typeName: String(p.typeName || ''),
        depth: String(p.depth || ''),
        maxVessel: String(p.maxVessel || ''),
        shelter: String(p.shelter || ''),
        fuel: Boolean(p.fuel),
        drydock: Boolean(p.drydock),
        repair: String(p.repair || ''),
        lat,
        lng,
      };
      const sizeKey = portHarborSizeKey(port.size);
      entries.push({
        port,
        sizeKey,
        position: C.Cartesian3.fromDegrees(lng, lat, 0),
        billboard: null,
        filterOn: true,
        eyeOn: true,
      });
      byId.set(port.id, port);
    }
    rebuildFacets();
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
  getPortSymbolCanvas();

  const pixelSize = overlays.portsSettings.pixelSize;
  const image = getPortSymbolCanvas();
  const col = new C.BillboardCollection();
  collection = props.viewer.scene.primitives.add(col);

  for (let i = 0; i < entries.length; ) {
    if (token !== buildToken || !isViewerAlive(props.viewer)) {
      building = false;
      return;
    }
    const end = Math.min(i + BUILD_CHUNK, entries.length);
    for (; i < end; i++) {
      const e = entries[i];
      e.filterOn = passesFilter(e.port);
      e.eyeOn = true;
      const dims = portSymbolDims(pixelSize, e.sizeKey);
      const css = colorForPort(e.port, e.sizeKey);
      e.billboard = col.add({
        position: e.position,
        image,
        width: dims.w,
        height: dims.h,
        color: C.Color.fromCssColorString(css).withAlpha(0.95),
        show: e.filterOn,
        verticalOrigin: C.VerticalOrigin.CENTER,
        horizontalOrigin: C.HorizontalOrigin.CENTER,
        disableDepthTestDistance: 0,
        id: { overlayType: 'port', portId: e.port.id, sizeKey: e.sizeKey },
      });
    }
    if (i < entries.length) await nextFrame();
  }

  building = false;
  if (token !== buildToken) return;

  applyAppearance();
  applyFilterVisibility();
  queueEyeCull();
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
  if (!overlays.enabled.ports || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'port') return;
  const port = byId.get(String(id.portId)) || null;
  if (!port) return;
  selected.value = port;
  if (selectedObject.open) void openPortObject(port);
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
  () => overlays.enabled.ports,
  (on) => {
    void syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () =>
    [
      overlays.portsSettings.color,
      overlays.portsSettings.colorBySize,
      overlays.portsSettings.pixelSize,
    ] as const,
  () => {
    if (overlays.enabled.ports) applyAppearance();
  }
);

watch(
  () =>
    [
      overlays.portsSettings.sizes.join('\0'),
      overlays.portsSettings.countries.join('\0'),
    ] as const,
  () => {
    if (overlays.enabled.ports) applyFilterVisibility();
  }
);

watch(
  () => props.viewer,
  () => {
    destroyCollection();
    bindHandler();
    if (overlays.enabled.ports) void syncLayer(true);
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
