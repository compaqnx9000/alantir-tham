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
const { trackPoints, trackIndexFloat, open, trackObjectId, trackCursor, peerTracks } =
  storeToRefs(store);

let trackEntity: any = null;
let cursorEntity: any = null;
const peerEntities = new Map<string, any>();
let builtForObject: string | null = null;
let builtPointCount = 0;

function clearPeers() {
  if (!isViewerAlive(props.viewer)) {
    peerEntities.clear();
    return;
  }
  for (const [id, ent] of peerEntities) {
    try {
      props.viewer.entities.remove(ent);
    } catch {
      /* ignore */
    }
    peerEntities.delete(id);
  }
}

function clearEntities() {
  if (!isViewerAlive(props.viewer)) {
    trackEntity = null;
    cursorEntity = null;
    builtForObject = null;
    builtPointCount = 0;
    peerEntities.clear();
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
  clearPeers();
  trackEntity = null;
  cursorEntity = null;
  builtForObject = null;
  builtPointCount = 0;
}

function ensureTrackPolyline(pts: { lat: number; lng: number }[], id: string, color: string) {
  if (!isViewerAlive(props.viewer) || pts.length < 2) return null;
  const positions = pts.map((p) => C.Cartesian3.fromDegrees(p.lng, p.lat, 120));
  let ent = props.viewer.entities.getById(id);
  if (ent) {
    ent.polyline.positions = positions;
    return ent;
  }
  return props.viewer.entities.add({
    id,
    polyline: {
      positions,
      width: id === 'ontology-object-track' ? 2.5 : 1.8,
      material: C.Color.fromCssColorString(color).withAlpha(0.85),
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

function syncPeers() {
  if (!isViewerAlive(props.viewer)) return;
  const wanted = new Set(peerTracks.value.map((p) => p.objectId));
  for (const id of [...peerEntities.keys()]) {
    if (!wanted.has(id)) {
      try {
        props.viewer.entities.remove(peerEntities.get(id));
      } catch {
        /* ignore */
      }
      peerEntities.delete(id);
    }
  }
  for (const peer of peerTracks.value) {
    const ent = ensureTrackPolyline(
      peer.points,
      `ontology-peer-track-${peer.objectId}`,
      peer.color
    );
    if (ent) peerEntities.set(peer.objectId, ent);
  }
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
      if (oid !== builtForObject || pts.length !== builtPointCount) {
        clearEntities();
      }
      trackEntity = ensureTrackPolyline(pts, 'ontology-object-track', '#d4a017');
      builtForObject = oid;
      builtPointCount = pts.length;
    }

    const cur = trackCursor.value;
    if (cur) ensureCursor(cur);
    syncPeers();
  } catch (err) {
    console.warn('[ObjectTrackLayer] sync failed', err);
  }
}

watch(
  () =>
    [
      Boolean(open.value),
      trackObjectId.value,
      trackPoints.value.length,
      trackIndexFloat.value,
      peerTracks.value.length,
      props.viewer,
    ] as const,
  () => syncGraphics(),
  { immediate: true }
);

onUnmounted(() => clearEntities());
</script>
