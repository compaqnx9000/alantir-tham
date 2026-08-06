<template></template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import { isViewerAlive } from '@/utils/cesium';
import {
  RADAR_MAX_ZOOM,
  RADAR_TILE_SIZE,
  buildRadarTileUrl,
  fetchWeatherMaps,
} from '@/utils/rainviewer';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();

/** Refresh metadata periodically; still only show the newest past frame. */
const REFRESH_MS = 5 * 60 * 1000;

let layer: any = null;
let refreshTimer: number | undefined;
let loadPromise: Promise<void> | null = null;
let gen = 0;

function clearLayer() {
  const prev = layer;
  layer = null;
  if (!prev) return;
  try {
    prev.show = false;
  } catch {
    // ignore
  }
  // Defer destroy so the current render frame cannot touch a destroyed layer.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!isViewerAlive(props.viewer)) return;
      try {
        if (prev && !prev.isDestroyed?.()) {
          props.viewer.imageryLayers.remove(prev, true);
        }
      } catch {
        // ignore
      }
    });
  });
}

function showLatest(host: string, path: string) {
  if (!isViewerAlive(props.viewer) || !host || !path) return;

  const provider = new C.UrlTemplateImageryProvider({
    url: buildRadarTileUrl(host, path),
    maximumLevel: RADAR_MAX_ZOOM,
    tileWidth: RADAR_TILE_SIZE,
    tileHeight: RADAR_TILE_SIZE,
    credit: 'Radar data © RainViewer (https://www.rainviewer.com/)',
  });
  const next = props.viewer.imageryLayers.addImageryProvider(provider);
  next.alpha = 0.85;

  const prev = layer;
  layer = next;
  if (prev) {
    try {
      prev.show = false;
    } catch {
      // ignore
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!isViewerAlive(props.viewer)) return;
        try {
          if (prev && !prev.isDestroyed?.()) {
            props.viewer.imageryLayers.remove(prev, true);
          }
        } catch {
          // ignore
        }
      });
    });
  }
}

function stopRefresh() {
  if (refreshTimer != null) {
    window.clearInterval(refreshTimer);
    refreshTimer = undefined;
  }
}

async function loadAndShow() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const data = await fetchWeatherMaps();
    const latest = data.frames[data.frames.length - 1];
    if (!latest) throw new Error('RainViewer past frames empty');
    showLatest(data.host, latest.path);
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

async function syncLayer(on: boolean) {
  const myGen = ++gen;
  stopRefresh();
  if (!on) {
    clearLayer();
    return;
  }
  try {
    await loadAndShow();
    if (myGen !== gen || !overlays.enabled.radar) return;
    refreshTimer = window.setInterval(async () => {
      if (!overlays.enabled.radar) return;
      const g = ++gen;
      try {
        await loadAndShow();
        if (g !== gen) return;
      } catch (err) {
        console.warn(err);
      }
    }, REFRESH_MS);
  } catch (err) {
    console.warn(err);
    clearLayer();
  }
}

watch(
  () => overlays.enabled.radar,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => props.viewer,
  () => {
    if (overlays.enabled.radar) syncLayer(true);
  }
);

onMounted(() => {
  if (overlays.enabled.radar) syncLayer(true);
});

onUnmounted(() => {
  gen += 1;
  stopRefresh();
  clearLayer();
});
</script>
