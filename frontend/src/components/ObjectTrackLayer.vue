<template>
  <!-- Imperative Cesium layer; no DOM chrome. -->
</template>

<script setup lang="ts">
import { watch, onUnmounted } from 'vue';
import * as Cesium from 'cesium';
import { storeToRefs } from 'pinia';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { isViewerAlive } from '@/utils/cesium';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const store = useSelectedObjectStore();
const { trackPoints, trackIndex, open, trackObjectId } = storeToRefs(store);

let trackEntity: any = null;
let cursorEntity: any = null;
let builtForObject: string | null = null;
let builtPointCount = 0;

function clearEntities() {
  if (!isViewerAlive(props.viewer)) {
    trackEntity = null;
    cursorEntity = null;
    builtForObject = null;
    builtPointCount = 0;
    return;
  }
  const entities = props.viewer.entities;
  for (const id of ['ontology-object-track', 'ontology-object-cursor']) {
    try {
      const existing = entities.getById(id);
      if (existing) entities.remove(existing);
    } catch {
      // ignore
    }
  }
  trackEntity = null;
  cursorEntity = null;
  builtForObject = null;
  builtPointCount = 0;
}

function ensureTrackPolyline(pts: { lat: number; lng: number }[]) {
  if (!isViewerAlive(props.viewer) || pts.length < 2) {
    if (trackEntity) {
      try {
        props.viewer.entities.remove(trackEntity);
      } catch {
        // ignore
      }
      trackEntity = null;
    }
    return;
  }
  const positions = pts.map((p) => C.Cartesian3.fromDegrees(p.lng, p.lat, 120));
  if (trackEntity) {
    trackEntity.polyline.positions = positions;
    return;
  }
  trackEntity = props.viewer.entities.add({
    id: 'ontology-object-track',
    polyline: {
      positions,
      width: 2.5,
      material: C.Color.fromCssColorString('#d4a017').withAlpha(0.85),
      clampToGround: false,
      arcType: C.ArcType.GEODESIC,
    },
  });
}

function ensureCursor(cur: { lat: number; lng: number; observedAt: string }) {
  if (!isViewerAlive(props.viewer)) return;
  const pos = C.Cartesian3.fromDegrees(cur.lng, cur.lat, 160);
  const label = cur.observedAt
    ? new Date(cur.observedAt).toISOString().slice(11, 19) + 'Z'
    : '';

  if (cursorEntity) {
    cursorEntity.position = pos;
    if (cursorEntity.label) cursorEntity.label.text = label;
    return;
  }

  cursorEntity = props.viewer.entities.add({
    id: 'ontology-object-cursor',
    position: pos,
    point: {
      pixelSize: 12,
      color: C.Color.fromCssColorString('#67e8f9'),
      outlineColor: C.Color.fromCssColorString('#0c0e12'),
      outlineWidth: 2,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
    label: {
      text: label,
      font: '11px IBM Plex Mono, monospace',
      fillColor: C.Color.fromCssColorString('#e8e2d2'),
      outlineColor: C.Color.BLACK,
      outlineWidth: 3,
      style: C.LabelStyle.FILL_AND_OUTLINE,
      pixelOffset: new C.Cartesian2(0, -18),
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      showBackground: true,
      backgroundColor: C.Color.fromCssColorString('#0c0e12').withAlpha(0.75),
      backgroundPadding: new C.Cartesian2(6, 4),
    },
  });
}

function syncGraphics() {
  try {
    if (!open.value || !isViewerAlive(props.viewer)) {
      clearEntities();
      return;
    }
    const pts = trackPoints.value;
    if (!pts.length) {
      clearEntities();
      return;
    }

    const oid = trackObjectId.value || '';
    const needRebuild =
      oid !== builtForObject || pts.length !== builtPointCount || !cursorEntity;

    if (needRebuild) {
      // Drop stale entities once when the track identity changes.
      if (oid !== builtForObject || pts.length !== builtPointCount) {
        clearEntities();
      }
      ensureTrackPolyline(pts);
      builtForObject = oid;
      builtPointCount = pts.length;
    }

    const i = Math.min(Math.max(trackIndex.value, 0), pts.length - 1);
    ensureCursor(pts[i]);
  } catch (err) {
    console.warn('[ObjectTrackLayer] sync failed', err);
  }
}

// Avoid deep:true — it can re-fire constantly on Pinia proxies and freeze the tab.
watch(
  () =>
    [
      Boolean(open.value),
      trackObjectId.value,
      trackPoints.value.length,
      trackIndex.value,
      props.viewer,
    ] as const,
  () => syncGraphics(),
  { immediate: true }
);

onUnmounted(() => {
  clearEntities();
});
</script>
