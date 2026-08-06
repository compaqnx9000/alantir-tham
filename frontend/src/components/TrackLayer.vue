<template>
  <div v-if="false"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';
import { useTrackStore } from '@/stores/tracks';
import { useWebSocket } from '@/composables/useWebSocket';
import type { Track } from '@/types/track';
import { isViewerAlive, removeEntity } from '@/utils/cesium';

const props = defineProps<{ viewer: any }>();
const store = useTrackStore();
const ws = useWebSocket();
const trackEntities: Record<string, { point: any; line: any }> = {};

async function ensureAndDraw(track: Track) {
  if (!store.points[track.id]) {
    await store.fetchPoints(track.id);
  }
  drawTrack(track);
}

function drawTrack(track: Track) {
  if (!isViewerAlive(props.viewer)) return;

  const existing = trackEntities[track.id];
  if (existing) {
    removeEntity(props.viewer, existing.point);
    removeEntity(props.viewer, existing.line);
  }

  const trackPoints = store.points[track.id] || [];
  const positions = trackPoints.map((p) =>
    (Cesium as any).Cartesian3.fromDegrees(p.lon, p.lat, p.altitude ?? 0)
  );

  const pointEntity = props.viewer.entities.add({
    position: (Cesium as any).Cartesian3.fromDegrees(
      track.latest_lon,
      track.latest_lat,
      track.latest_altitude ?? 0
    ),
    point: {
      pixelSize: 14,
      color: (Cesium as any).Color.YELLOW,
      outlineColor: (Cesium as any).Color.BLACK,
      outlineWidth: 2,
    },
    label: {
      text: track.platform_name,
      font: '12px sans-serif',
      fillColor: (Cesium as any).Color.WHITE,
      verticalOrigin: (Cesium as any).VerticalOrigin.BOTTOM,
      pixelOffset: new (Cesium as any).Cartesian2(0, -15),
    },
  });

  let lineEntity = null;
  if (positions.length > 1) {
    lineEntity = props.viewer.entities.add({
      polyline: {
        positions,
        width: 2,
        material: (Cesium as any).Color.YELLOW.withAlpha(0.8),
      },
    });
  }

  trackEntities[track.id] = { point: pointEntity, line: lineEntity };
}

onMounted(async () => {
  ws.connect();
  await store.fetchTracks();
  for (const track of store.tracks) {
    await ensureAndDraw(track);
  }
});

watch(
  () => ws.lastMessage.value,
  (msg) => {
    if (msg?.type === 'track:update') {
      const track = msg.payload as Track;
      store.upsertTrack(track);
      ensureAndDraw(track);
    }
  }
);

onUnmounted(() => {
  for (const id in trackEntities) {
    const e = trackEntities[id];
    removeEntity(props.viewer, e.point);
    removeEntity(props.viewer, e.line);
  }
  ws.disconnect();
});
</script>
