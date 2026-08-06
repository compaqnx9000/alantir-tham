<template>
  <div v-if="false"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';
import { useAreasStore } from '@/stores/areas';
import type { Area } from '@/types/geo';
import { areaBounds, areaRing } from '@/utils/areaCentroid';
import { isViewerAlive, removeEntity } from '@/utils/cesium';

const props = defineProps<{ viewer: any }>();
const store = useAreasStore();
const C = Cesium as any;

const entities: any[] = [];
let lastFlownRev = -1;

const colors: Record<string, any> = {
  aoi: C.Color.GREEN,
  no_fly: C.Color.RED,
  mission: C.Color.YELLOW,
  admin: C.Color.BLUE,
  zone: C.Color.CYAN,
};

function getColor(type: string, focused: boolean) {
  const base = colors[type] || C.Color.WHITE;
  return base.withAlpha(focused ? 0.45 : 0.22);
}

function clear() {
  for (const e of entities) {
    removeEntity(props.viewer, e);
  }
  entities.length = 0;
}

function addArea(area: Area, focused: boolean) {
  if (!isViewerAlive(props.viewer)) return;
  const ring = areaRing(area);
  if (ring.length < 3) return;
  const positions = ring.map(([lng, lat]) => C.Cartesian3.fromDegrees(lng, lat));

  const color = getColor(area.type, focused);
  const poly = props.viewer.entities.add({
    id: `ops-area-${area.id}`,
    name: area.name,
    polygon: {
      hierarchy: new C.PolygonHierarchy(positions),
      material: color,
      outline: false,
      height: 0,
    },
  });
  entities.push(poly);

  if (focused) {
    const outline = props.viewer.entities.add({
      id: `ops-area-outline-${area.id}`,
      name: `${area.name} outline`,
      polyline: {
        positions: [...positions, positions[0]],
        width: 3,
        material: (colors[area.type] || C.Color.CYAN).withAlpha(0.95),
        clampToGround: false,
      },
    });
    entities.push(outline);
  }
}

function redraw() {
  if (!isViewerAlive(props.viewer)) return;
  clear();
  const focusId = store.focusedAreaId;
  // Only draw the explicitly focused area (hide when focus cleared).
  if (!focusId) return;
  const area = store.findById(focusId);
  if (area) addArea(area, true);
}

function flyToFocused() {
  if (!isViewerAlive(props.viewer)) return;
  const id = store.focusedAreaId;
  if (!id) return;
  const area = store.findById(id);
  if (!area) return;
  const b = areaBounds(area, 0.8);
  if (!b) return;
  props.viewer.camera.flyTo({
    destination: C.Rectangle.fromDegrees(b.west, b.south, b.east, b.north),
    duration: 1.2,
  });
}

async function sync(fly: boolean) {
  await store.ensureLoaded();
  if (!store.areas.length) {
    try {
      await store.fetchAreas();
    } catch (err) {
      console.warn('[areas] fetch failed', err);
    }
  }
  redraw();
  if (fly && store.focusedAreaId) flyToFocused();
}

onMounted(() => {
  void sync(false);
});

watch(
  () => [store.areas.length, store.focusedAreaId, store.focusRevision] as const,
  ([, , rev]) => {
    const shouldFly = rev !== lastFlownRev && Boolean(store.focusedAreaId);
    lastFlownRev = rev;
    redraw();
    if (shouldFly) flyToFocused();
  }
);

onUnmounted(() => {
  clear();
});
</script>
