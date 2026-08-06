<template>
  <OsintEventPopup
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
import type { OsintEventFeature } from '@/types/osintEvent';
import { isViewerAlive } from '@/utils/cesium';
import OsintEventPopup from '@/components/OsintEventPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = '/gridline/api/conflict';
const overlays = useOverlaysStore();

const selected = ref<OsintEventFeature | null>(null);
let points: OsintEventFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;

function styleForSeverity(severity: string) {
  const s = severity.toLowerCase();
  if (s === 'critical' || s === 'high') {
    return { fill: '#e85d5d', outline: '#ff6b6b', size: 12 };
  }
  if (s === 'medium' || s === 'moderate') {
    return { fill: '#e6a23c', outline: '#f0b85a', size: 11 };
  }
  return { fill: '#c8b06a', outline: '#ddd0a0', size: 9 };
}

async function ensureData() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load OSINT events (${res.status})`);
    const raw = await res.json();
    const list = (Array.isArray(raw) ? raw : raw.data || raw.events || []) as any[];
    points = list
      .map((p, index) => {
        const lat = Number(p.lat);
        const lng = Number(p.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const sourceCount = Number(p.sourceCount);
        return {
          id: String(p.id || `osint-${index}`),
          type: String(p.type || ''),
          severity: String(p.severity || 'low'),
          headline: String(p.headline || 'OSINT Event'),
          summary: String(p.summary || ''),
          locationName: String(p.locationName || ''),
          country: String(p.country || ''),
          source: String(p.source || ''),
          sourceUrl: String(p.sourceUrl || p.sources?.[0]?.url || ''),
          timestamp: String(p.timestamp || ''),
          sourceCount: Number.isFinite(sourceCount) ? sourceCount : null,
          lat,
          lng,
        } as OsintEventFeature;
      })
      .filter(Boolean) as OsintEventFeature[];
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

  const collection = new C.PointPrimitiveCollection();
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const style = styleForSeverity(p.severity);
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: style.size,
      color: C.Color.fromCssColorString(style.fill).withAlpha(0.45),
      outlineColor: C.Color.fromCssColorString(style.outline),
      outlineWidth: 2,
      id: { overlayType: 'osint', index: i },
    });
  }
  primitives = props.viewer.scene.primitives.add(collection);
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearPrimitives();
    points = [];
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
  if (!overlays.enabled.osint || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'osint') return;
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
  () => overlays.enabled.osint,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.osint) syncLayer(true);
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
});
</script>
