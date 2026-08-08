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
} from '@/stores/overlays';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { ensurePortObject } from '@/api/objects';
import type { PortFeature } from '@/types/port';
import { isViewerAlive } from '@/utils/cesium';
import PortPopup from '@/components/PortPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = '/data/ports.json';
const overlays = useOverlaysStore();
const selectedObject = useSelectedObjectStore();

const selected = ref<PortFeature | null>(null);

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
  // Fallback: open by alias even if ensure failed mid-flight.
  selectedObject.openByAlias('port', p.id, {
    title: p.name,
    lat: p.lat,
    lng: p.lng,
  });
}
let ports: PortFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;

function rebuildFacets() {
  const countries = new Set<string>();
  for (const p of ports) {
    const c = (p.country || '').trim();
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

function colorForPort(p: PortFeature): string {
  const s = overlays.portsSettings;
  if (!s.colorBySize) return s.color;
  const sk = portHarborSizeKey(p.size);
  return sk ? PORT_SIZE_COLORS[sk] : s.color;
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load ports (${res.status})`);
    const raw = await res.json();
    const list = (Array.isArray(raw) ? raw : raw.data || []) as any[];
    ports = list
      .map((p, index) => {
        const lat = Number(p.lat);
        const lng = Number(p.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return {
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
        } as PortFeature;
      })
      .filter(Boolean) as PortFeature[];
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
  if (!isViewerAlive(props.viewer) || !ports.length) return;
  clearPrimitives();

  const { pixelSize } = overlays.portsSettings;
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 9));
  const collection = new C.PointPrimitiveCollection();

  for (let i = 0; i < ports.length; i++) {
    const p = ports[i];
    if (!passesFilter(p)) continue;
    const css = colorForPort(p);
    collection.add({
      // Slight height avoids ellipsoid z-fighting; keep depth test so
      // far-side points do not project through the globe in 3D.
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: C.Color.fromCssColorString(css).withAlpha(0.2),
      outlineColor: C.Color.fromCssColorString(css),
      outlineWidth: 2,
      id: { overlayType: 'port', index: i },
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
  if (!overlays.enabled.ports || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'port') return;
  const port = ports[id.index];
  if (!port) return;
  selected.value = port;
  // If object panel already open, switch to this target without requiring「打开对象」.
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
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.portsSettingsRevision,
  () => {
    if (!overlays.enabled.ports || !loaded) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.ports) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  selected.value = null;
  clearPrimitives();
  ports = [];
  loaded = false;
});
</script>
