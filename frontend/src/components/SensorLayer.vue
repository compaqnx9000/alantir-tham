<template>
  <div v-if="false"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import * as Cesium from 'cesium';
import { useSensorsStore } from '@/stores/sensors';
import type { Sensor } from '@/types/geo';
import { isViewerAlive, removeEntity } from '@/utils/cesium';

const props = defineProps<{ viewer: any }>();
const store = useSensorsStore();
const entities: any[] = [];

const colors: Record<string, any> = {
  uav: (Cesium as any).Color.ORANGE,
  iot: (Cesium as any).Color.GREEN,
  radar: (Cesium as any).Color.BLUE,
  manual: (Cesium as any).Color.GRAY,
};

function getColor(type: string) {
  return colors[type] || (Cesium as any).Color.WHITE;
}

function addSensor(sensor: Sensor) {
  if (!isViewerAlive(props.viewer)) return;
  if (sensor.lon == null || sensor.lat == null) return;
  const entity = props.viewer.entities.add({
    position: (Cesium as any).Cartesian3.fromDegrees(sensor.lon, sensor.lat, 100),
    point: {
      pixelSize: 12,
      color: getColor(sensor.type),
      outlineColor: (Cesium as any).Color.WHITE,
      outlineWidth: 2,
    },
    label: {
      text: sensor.name,
      font: '12px sans-serif',
      fillColor: (Cesium as any).Color.WHITE,
      verticalOrigin: (Cesium as any).VerticalOrigin.BOTTOM,
      pixelOffset: new (Cesium as any).Cartesian2(0, -10),
    },
  });
  entities.push(entity);
}

function clear() {
  for (const e of entities) {
    removeEntity(props.viewer, e);
  }
  entities.length = 0;
}

onMounted(async () => {
  await store.fetchSensors();
  if (isViewerAlive(props.viewer) && store.sensors) {
    clear();
    store.sensors.forEach(addSensor);
  }
});

onUnmounted(() => {
  clear();
});
</script>
