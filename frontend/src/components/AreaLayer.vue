<template>
  <div v-if="false"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import * as Cesium from 'cesium';
import { useAreasStore } from '@/stores/areas';
import type { Area } from '@/types/geo';

const props = defineProps<{ viewer: any }>();
const store = useAreasStore();
const entities: any[] = [];

const colors: Record<string, any> = {
  aoi: (Cesium as any).Color.GREEN,
  no_fly: (Cesium as any).Color.RED,
  mission: (Cesium as any).Color.YELLOW,
  admin: (Cesium as any).Color.BLUE,
  zone: (Cesium as any).Color.CYAN,
};

function getColor(type: string) {
  return (colors[type] || (Cesium as any).Color.WHITE).withAlpha(0.35);
}

function addArea(area: Area) {
  if (!area.geojson || area.geojson.type !== 'Polygon') return;
  const ring = area.geojson.coordinates[0];
  const positions = ring.map((c: number[]) =>
    (Cesium as any).Cartesian3.fromDegrees(c[0], c[1])
  );

  const color = getColor(area.type);
  const entity = props.viewer.entities.add({
    name: area.name,
    polygon: {
      hierarchy: new (Cesium as any).PolygonHierarchy(positions),
      material: color,
      outline: true,
      outlineColor: color.withAlpha(1.0),
      outlineWidth: 2,
    },
  });
  entities.push(entity);
}

function clear() {
  for (const e of entities) {
    props.viewer.entities.remove(e);
  }
  entities.length = 0;
}

onMounted(async () => {
  await store.fetchAreas();
  if (props.viewer && store.areas) {
    clear();
    store.areas.forEach(addArea);
  }
});

onUnmounted(() => {
  if (props.viewer) clear();
});
</script>
