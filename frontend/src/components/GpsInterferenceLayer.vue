<template>
  <GpsInterferencePopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    :data-date="dataDate"
    @close="closeSelected"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import type { GpsInterferenceFeature } from '@/types/gpsInterference';
import { isViewerAlive } from '@/utils/cesium';
import {
  fetchGpsInterferenceFeatures,
  styleForLevel,
} from '@/utils/gpsInterference';
import GpsInterferencePopup from '@/components/GpsInterferencePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();

const selected = ref<GpsInterferenceFeature | null>(null);
const dataDate = ref('');
let points: GpsInterferenceFeature[] = [];
let visible: GpsInterferenceFeature[] = [];
let loadPromise: Promise<void> | null = null;
let fillPrimitive: any = null;
let edgePrimitive: any = null;
let outlineEntity: any = null;
let handler: any = null;

function filterVisible(): GpsInterferenceFeature[] {
  const levels = overlays.gpsSettings.levels;
  if (!levels.length) return points;
  const set = new Set(levels);
  return points.filter((p) => set.has(p.level));
}

function clearOutline() {
  if (!isViewerAlive(props.viewer)) {
    outlineEntity = null;
    return;
  }
  if (outlineEntity) {
    try {
      props.viewer.entities.remove(outlineEntity);
    } catch {
      // ignore
    }
    outlineEntity = null;
  }
}

function showOutline(feat: GpsInterferenceFeature) {
  clearOutline();
  if (!isViewerAlive(props.viewer) || feat.ring.length < 2) return;
  const positions = feat.ring.map(([lng, lat]) =>
    C.Cartesian3.fromDegrees(lng, lat, 80)
  );
  const color =
    feat.level === 'high'
      ? C.Color.fromCssColorString('#ff8a8a')
      : C.Color.fromCssColorString('#ffd080');
  outlineEntity = props.viewer.entities.add({
    id: `gps-hex-sel-${feat.hex}`,
    polyline: {
      positions,
      width: 3,
      material: color,
      clampToGround: false,
      arcType: C.ArcType.RHUMB,
    },
  });
}

function closeSelected() {
  selected.value = null;
  clearOutline();
}

async function ensureData() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const { list, date } = await fetchGpsInterferenceFeatures();
    points = list;
    dataDate.value = date;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function clearPrimitives() {
  if (!isViewerAlive(props.viewer)) {
    fillPrimitive = null;
    edgePrimitive = null;
    return;
  }
  for (const prim of [fillPrimitive, edgePrimitive]) {
    if (!prim) continue;
    try {
      props.viewer.scene.primitives.remove(prim);
    } catch {
      // ignore
    }
  }
  fillPrimitive = null;
  edgePrimitive = null;
}

/** Flatten closed H3 ring → lng,lat,... for Cesium (drop duplicate close vertex). */
function ringToDegreesArray(ring: Array<[number, number]>) {
  const flat: number[] = [];
  if (!ring.length) return flat;
  const n = ring.length;
  const closed =
    n > 1 &&
    ring[0][0] === ring[n - 1][0] &&
    ring[0][1] === ring[n - 1][1];
  const end = closed ? n - 1 : n;
  for (let i = 0; i < end; i++) {
    flat.push(ring[i][0], ring[i][1]);
  }
  return flat;
}

function showPrimitives() {
  if (!isViewerAlive(props.viewer)) return;
  clearPrimitives();
  visible = filterVisible();
  if (selected.value && !visible.some((p) => p.id === selected.value?.id)) {
    closeSelected();
  }
  if (!visible.length) return;

  const fillInstances: any[] = [];
  const edgeInstances: any[] = [];

  for (let i = 0; i < visible.length; i++) {
    const p = visible[i];
    const flat = ringToDegreesArray(p.ring);
    if (flat.length < 6) continue;

    const style = styleForLevel(p.level);
    const fill = C.Color.fromCssColorString(style.fill).withAlpha(
      p.level === 'high' ? 0.42 : 0.28
    );
    const edge = C.Color.fromCssColorString(style.outline).withAlpha(0.55);
    const positions = C.Cartesian3.fromDegreesArray(flat);

    fillInstances.push(
      new C.GeometryInstance({
        geometry: new C.PolygonGeometry({
          polygonHierarchy: new C.PolygonHierarchy(positions),
          height: 40,
          vertexFormat: C.PerInstanceColorAppearance.VERTEX_FORMAT,
        }),
        attributes: {
          color: C.ColorGeometryInstanceAttribute.fromColor(fill),
        },
        id: { overlayType: 'gps', index: i },
      })
    );

    // Closed outline for hex look even when zoomed out
    const outlinePositions = p.ring.map(([lng, lat]) =>
      C.Cartesian3.fromDegrees(lng, lat, 45)
    );
    edgeInstances.push(
      new C.GeometryInstance({
        geometry: new C.PolylineGeometry({
          positions: outlinePositions,
          width: 1.25,
          vertexFormat: C.PolylineColorAppearance.VERTEX_FORMAT,
          arcType: C.ArcType.RHUMB,
        }),
        attributes: {
          color: C.ColorGeometryInstanceAttribute.fromColor(edge),
        },
        id: { overlayType: 'gps', index: i },
      })
    );
  }

  if (fillInstances.length) {
    fillPrimitive = props.viewer.scene.primitives.add(
      new C.Primitive({
        geometryInstances: fillInstances,
        appearance: new C.PerInstanceColorAppearance({
          flat: true,
          translucent: true,
          closed: false,
        }),
        asynchronous: true,
        releaseGeometryInstances: true,
      })
    );
  }

  if (edgeInstances.length) {
    edgePrimitive = props.viewer.scene.primitives.add(
      new C.Primitive({
        geometryInstances: edgeInstances,
        appearance: new C.PolylineColorAppearance({
          translucent: true,
        }),
        asynchronous: true,
        releaseGeometryInstances: true,
      })
    );
  }
}

async function syncLayer(on: boolean) {
  if (!on) {
    closeSelected();
    clearPrimitives();
    points = [];
    visible = [];
    dataDate.value = '';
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
  if (!overlays.enabled.gps || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'gps') return;
  const point = visible[id.index];
  if (!point) return;
  selected.value = point;
  showOutline(point);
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
  () => overlays.enabled.gps,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.gpsSettingsRevision,
  () => {
    if (!overlays.enabled.gps) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.gps) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  closeSelected();
  clearPrimitives();
  points = [];
  visible = [];
});
</script>
