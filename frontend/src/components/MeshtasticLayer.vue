<template>
  <MeshtasticPopup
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
import type { MeshtasticNodeFeature } from '@/types/meshtastic';
import { meshRoleColor, meshStatusKey } from '@/types/meshtastic';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';
import MeshtasticPopup from '@/components/MeshtasticPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/meshtastic.json');
const overlays = useOverlaysStore();

const selected = ref<MeshtasticNodeFeature | null>(null);
let points: MeshtasticNodeFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;

function numOrNull(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function rebuildFacets() {
  const roles = new Set<string>();
  const regions = new Set<string>();
  const hardwares = new Set<string>();
  for (const p of points) {
    const role = (p.role || '').trim();
    if (role) roles.add(role);
    const region = (p.region || '').trim();
    if (region) regions.add(region);
    const hw = (p.hwModel || '').trim();
    if (hw) hardwares.add(hw);
  }
  overlays.setMeshFacets({
    roles: [...roles].sort((a, b) => a.localeCompare(b)),
    regions: [...regions].sort((a, b) => a.localeCompare(b)),
    hardwares: [...hardwares].sort((a, b) => a.localeCompare(b)),
  });
}

function passesFilter(p: MeshtasticNodeFeature): boolean {
  const s = overlays.meshSettings;
  if (s.roles.length) {
    const role = (p.role || '').trim();
    if (!role || !s.roles.includes(role)) return false;
  }
  if (s.regions.length) {
    const region = (p.region || '').trim();
    if (!region || !s.regions.includes(region)) return false;
  }
  if (s.statuses.length) {
    if (!s.statuses.includes(meshStatusKey(p.online))) return false;
  }
  if (s.hardwares.length) {
    const hw = (p.hwModel || '').trim();
    if (!hw || !s.hardwares.includes(hw)) return false;
  }
  return true;
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load meshtastic nodes (${res.status})`);
    const raw = await res.json();
    const list = (Array.isArray(raw) ? raw : raw.data || []) as any[];
    points = list
      .map((p, index) => {
        const lat = Number(p.lat);
        const lng = Number(p.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        // Drop Null Island / unset GPS fixes (near 0,0).
        if (Math.abs(lat) < 0.05 && Math.abs(lng) < 0.05) return null;
        return {
          id: String(p.id ?? `mesh-${index}`),
          longName: String(p.longName || ''),
          shortName: String(p.shortName || ''),
          hwModel: String(p.hwModel || ''),
          role: String(p.role || ''),
          fwVersion: String(p.fwVersion || ''),
          region: String(p.region || ''),
          batteryLevel: numOrNull(p.batteryLevel),
          voltage: numOrNull(p.voltage),
          chUtil: numOrNull(p.chUtil),
          airUtilTx: numOrNull(p.airUtilTx),
          altitude: numOrNull(p.altitude),
          temperature: numOrNull(p.temperature),
          humidity: numOrNull(p.humidity),
          pressure: numOrNull(p.pressure),
          lastSeen: p.lastSeen == null ? '' : String(p.lastSeen),
          online: Boolean(p.online),
          lat,
          lng,
        } as MeshtasticNodeFeature;
      })
      .filter(Boolean) as MeshtasticNodeFeature[];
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

  const size = Math.max(3, Math.min(18, Number(overlays.meshSettings.pixelSize) || 4));
  const collection = new C.PointPrimitiveCollection();

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!passesFilter(p)) continue;
    const css = meshRoleColor(p.role);
    const alpha = p.online ? 0.55 : 0.28;
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: C.Color.fromCssColorString(css).withAlpha(alpha),
      outlineColor: C.Color.fromCssColorString(css).withAlpha(p.online ? 0.95 : 0.55),
      outlineWidth: 1,
      id: { overlayType: 'meshtastic', index: i },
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
  if (!overlays.enabled.mesh || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'meshtastic') return;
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
  () => overlays.enabled.mesh,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.meshSettingsRevision,
  () => {
    if (!overlays.enabled.mesh || !loaded) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.mesh) syncLayer(true);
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
