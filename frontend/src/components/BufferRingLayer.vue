<template>
  <!-- Imperative Cesium buffer ring; no DOM chrome. -->
</template>

<script setup lang="ts">
import { watch, onUnmounted } from 'vue';
import * as Cesium from 'cesium';
import { storeToRefs } from 'pinia';
import { useGeoAnalysisStore } from '@/stores/geoAnalysis';
import { isViewerAlive } from '@/utils/cesium';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const geo = useGeoAnalysisStore();
const { center, radiusMeters, ringVisible } = storeToRefs(geo);

let ringEntity: any = null;
let raf = 0;

function clearRing() {
  if (raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  if (!isViewerAlive(props.viewer)) {
    ringEntity = null;
    return;
  }
  try {
    const existing = props.viewer.entities.getById('geo-buffer-ring');
    if (existing) props.viewer.entities.remove(existing);
  } catch {
    // ignore
  }
  ringEntity = null;
}

/** Cheap outline ring via polyline — ellipse.outline freezes some GPUs with dense layers. */
function circlePositions(lng: number, lat: number, radiusM: number, steps = 64) {
  const positions: any[] = [];
  const R = 6378137;
  const latR = (lat * Math.PI) / 180;
  const lngR = (lng * Math.PI) / 180;
  const ang = radiusM / R;
  for (let i = 0; i <= steps; i++) {
    const brng = (2 * Math.PI * i) / steps;
    const lat2 = Math.asin(
      Math.sin(latR) * Math.cos(ang) + Math.cos(latR) * Math.sin(ang) * Math.cos(brng)
    );
    const lng2 =
      lngR +
      Math.atan2(
        Math.sin(brng) * Math.sin(ang) * Math.cos(latR),
        Math.cos(ang) - Math.sin(latR) * Math.sin(lat2)
      );
    positions.push(C.Cartesian3.fromRadians(lng2, lat2, 80));
  }
  return positions;
}

function syncRing() {
  if (raf) cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    raf = 0;
    if (!isViewerAlive(props.viewer) || !ringVisible.value || !center.value) {
      clearRing();
      return;
    }
    const { lat, lng } = center.value;
    const r = radiusMeters.value;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(r) || r <= 0) {
      clearRing();
      return;
    }

    const positions = circlePositions(lng, lat, r);
    if (ringEntity) {
      ringEntity.polyline.positions = positions;
      return;
    }

    ringEntity = props.viewer.entities.add({
      id: 'geo-buffer-ring',
      polyline: {
        positions,
        width: 2,
        material: C.Color.fromCssColorString('#00ff9d').withAlpha(0.85),
        clampToGround: false,
        arcType: C.ArcType.GEODESIC,
      },
    });
  });
}

watch(
  [() => center.value?.lat, () => center.value?.lng, radiusMeters, ringVisible, () => props.viewer],
  syncRing
);

onUnmounted(() => {
  clearRing();
});
</script>
