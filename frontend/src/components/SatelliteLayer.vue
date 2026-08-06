<template>
  <div v-if="false"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';
import { useSatelliteStore } from '@/stores/satellites';
import { useWebSocket } from '@/composables/useWebSocket';
import type { Satellite } from '@/types/satellite';
import { isViewerAlive, removeEntity } from '@/utils/cesium';

const props = defineProps<{ viewer: any }>();
const store = useSatelliteStore();
const ws = useWebSocket();
const entities: Record<string, { point: any; line: any }> = {};

function toCartesian3(position: { lon: number; lat: number; altitude: number }) {
  return (Cesium as any).Cartesian3.fromDegrees(
    position.lon,
    position.lat,
    (position.altitude ?? 0) * 1000
  );
}

function drawSatellite(sat: Satellite) {
  if (!isViewerAlive(props.viewer)) return;

  const existing = entities[sat.id];
  if (existing) {
    removeEntity(props.viewer, existing.point);
    removeEntity(props.viewer, existing.line);
  }

  const orbit = store.orbits[sat.id] || [];
  const positions = orbit.map((p) => toCartesian3(p));

  const point = props.viewer.entities.add({
    position: positions[0] || toCartesian3({ lon: 0, lat: 0, altitude: 0 }),
    point: {
      pixelSize: 10,
      color: (Cesium as any).Color.CYAN,
      outlineColor: (Cesium as any).Color.WHITE,
      outlineWidth: 1,
    },
    label: {
      text: sat.name,
      font: '12px sans-serif',
      fillColor: (Cesium as any).Color.WHITE,
      verticalOrigin: (Cesium as any).VerticalOrigin.BOTTOM,
      pixelOffset: new (Cesium as any).Cartesian2(0, -10),
    },
  });

  let line = null;
  if (positions.length > 1) {
    line = props.viewer.entities.add({
      polyline: {
        positions,
        width: 2,
        material: (Cesium as any).Color.CYAN.withAlpha(0.7),
      },
    });
  }

  entities[sat.id] = { point, line };
}

function updatePosition(satId: string, position: { lon: number; lat: number; altitude: number }) {
  if (!isViewerAlive(props.viewer)) return;
  const e = entities[satId];
  if (e?.point) {
    e.point.position = toCartesian3(position);
  }
}

onMounted(async () => {
  ws.connect();
  await store.fetchSatellites();
  for (const sat of store.satellites) {
    await store.fetchOrbit(sat.id);
    drawSatellite(sat);
  }
});

watch(
  () => ws.lastMessage.value,
  (msg) => {
    if (msg?.type === 'satellite:position') {
      const data = msg.payload;
      store.updatePosition(data.id, data.position);
      updatePosition(data.id, data.position);
    }
  }
);

onUnmounted(() => {
  for (const id in entities) {
    const e = entities[id];
    removeEntity(props.viewer, e.point);
    removeEntity(props.viewer, e.line);
  }
  ws.disconnect();
});
</script>
