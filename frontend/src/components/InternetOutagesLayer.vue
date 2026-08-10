<template>
  <InternetOutagePopup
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
import type { InternetOutageFeature } from '@/types/internetOutage';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';
import InternetOutagePopup from '@/components/InternetOutagePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/internet-outages.json');
const overlays = useOverlaysStore();

const selected = ref<InternetOutageFeature | null>(null);
let points: InternetOutageFeature[] = [];
let visible: InternetOutageFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;

function styleForLevel(level: string) {
  const s = level.toLowerCase();
  if (s.includes('critical') || s.includes('outage') || s.includes('severe')) {
    return { fill: '#e85d5d', outline: '#ff6b6b' };
  }
  if (s.includes('warn') || s.includes('elevated') || s.includes('degraded')) {
    return { fill: '#e6a23c', outline: '#f0b85a' };
  }
  return { fill: '#c77dff', outline: '#d9a8ff' };
}

function rebuildFacets() {
  const levels = new Set<string>();
  for (const p of points) {
    const lv = (p.level || '').trim();
    if (lv) levels.add(lv);
  }
  overlays.setOutagesFacets({
    levels: [...levels].sort((a, b) => a.localeCompare(b)),
  });
}

function filterVisible(): InternetOutageFeature[] {
  const selectedLevels = overlays.outagesSettings.levels;
  if (!selectedLevels.length) return points;
  const set = new Set(selectedLevels);
  return points.filter((p) => set.has((p.level || '').trim()));
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load internet outages (${res.status})`);
    const raw = await res.json();
    const list = (Array.isArray(raw) ? raw : raw.data || []) as any[];
    points = list
      .map((p, index) => {
        const lat = Number(p.lat);
        const lng = Number(p.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const score = Number(p.score);
        const bgpScore = Number(p.bgpScore);
        const ucsdScore = Number(p.ucsdScore);
        return {
          id: String(p.countryCode || p.country || `outage-${index}`),
          country: String(p.country || '—'),
          countryCode: String(p.countryCode || ''),
          score: Number.isFinite(score) ? score : null,
          bgpScore: Number.isFinite(bgpScore) ? bgpScore : null,
          ucsdScore: Number.isFinite(ucsdScore) ? ucsdScore : null,
          level: String(p.level || ''),
          lat,
          lng,
        } as InternetOutageFeature;
      })
      .filter(Boolean) as InternetOutageFeature[];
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
  if (selected.value && !visible.some((p) => p.id === selected.value?.id)) {
    selected.value = null;
  }
  if (!visible.length) return;

  const size = Math.max(3, Math.min(18, Number(overlays.outagesSettings.pixelSize) || 9));
  const collection = new C.PointPrimitiveCollection();

  for (let i = 0; i < visible.length; i++) {
    const p = visible[i];
    const style = styleForLevel(p.level);
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: C.Color.fromCssColorString(style.fill).withAlpha(0.35),
      outlineColor: C.Color.fromCssColorString(style.outline),
      outlineWidth: 2,
      id: { overlayType: 'internet-outage', index: i },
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
  if (!overlays.enabled.outages || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'internet-outage') return;
  const point = visible[id.index];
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
  () => overlays.enabled.outages,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.outagesSettingsRevision,
  () => {
    if (!overlays.enabled.outages) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.outages) syncLayer(true);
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
  visible = [];
  loaded = false;
});
</script>
