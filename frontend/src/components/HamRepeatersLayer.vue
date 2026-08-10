<template>
  <HamRepeaterPopup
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
import type { HamRepeaterFeature } from '@/types/hamRepeater';
import { hamBandColor, hamBandKey } from '@/types/hamRepeater';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';
import HamRepeaterPopup from '@/components/HamRepeaterPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/ham-repeaters.json');
const overlays = useOverlaysStore();

const selected = ref<HamRepeaterFeature | null>(null);
let points: HamRepeaterFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;

function rebuildFacets() {
  const bands = new Set<string>();
  const modes = new Set<string>();
  const statuses = new Set<string>();
  for (const p of points) {
    if (p.band && p.band !== '—') bands.add(p.band);
    const m = (p.mode || '').trim();
    if (m) modes.add(m);
    const s = (p.status || '').trim();
    if (s) statuses.add(s);
  }
  overlays.setHamFacets({
    bands: [...bands].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    modes: [...modes].sort((a, b) => a.localeCompare(b)),
    statuses: ['On-air', 'Off-air'].filter((s) => statuses.has(s)).concat(
      [...statuses].filter((s) => s !== 'On-air' && s !== 'Off-air').sort()
    ),
  });
}

function passesFilter(p: HamRepeaterFeature): boolean {
  const s = overlays.hamSettings;
  if (s.bands.length && !s.bands.includes(p.band)) return false;
  if (s.modes.length) {
    const m = (p.mode || '').trim();
    if (!m || !s.modes.includes(m)) return false;
  }
  if (s.statuses.length) {
    const st = (p.status || '').trim();
    if (!st || !s.statuses.includes(st)) return false;
  }
  return true;
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load ham repeaters (${res.status})`);
    const raw = await res.json();
    const list = (Array.isArray(raw) ? raw : raw.data || []) as any[];
    points = list
      .map((p, index) => {
        const lat = Number(p.lat);
        const lng = Number(p.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const frequency = String(p.frequency || '');
        return {
          id: String(p.id ?? `ham-${index}`),
          callsign: String(p.callsign || '—'),
          frequency,
          city: String(p.city || ''),
          mode: String(p.mode || '').trim(),
          status: String(p.status || '').trim(),
          band: hamBandKey(frequency),
          lat,
          lng,
        } as HamRepeaterFeature;
      })
      .filter(Boolean) as HamRepeaterFeature[];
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

  const size = Math.max(3, Math.min(18, Number(overlays.hamSettings.pixelSize) || 4));
  const collection = new C.PointPrimitiveCollection();

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!passesFilter(p)) continue;
    const css = hamBandColor(p.band);
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: C.Color.fromCssColorString(css).withAlpha(0.35),
      outlineColor: C.Color.fromCssColorString(css),
      outlineWidth: 1,
      id: { overlayType: 'ham-repeater', index: i },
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
  if (!overlays.enabled.ham || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'ham-repeater') return;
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
  () => overlays.enabled.ham,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.hamSettingsRevision,
  () => {
    if (!overlays.enabled.ham || !loaded) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.ham) syncLayer(true);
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
