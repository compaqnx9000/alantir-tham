<template>
  <!-- Link analysis map markers + path polylines -->
</template>

<script setup lang="ts">
import { watch, onUnmounted } from 'vue';
import * as Cesium from 'cesium';
import { storeToRefs } from 'pinia';
import { useLinkAnalysisStore } from '@/stores/linkAnalysis';
import { isViewerAlive } from '@/utils/cesium';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const links = useLinkAnalysisStore();
const { mapNodes, mapEdges, highlightIds, open, mapVisible, centerId } = storeToRefs(links);

const NODE_PREFIX = 'link-an-node-';
const EDGE_PREFIX = 'link-an-edge-';
let drawnNodeIds: string[] = [];
let drawnEdgeIds: string[] = [];
let raf = 0;
let syncing = false;

const COLOR_H1 = C.Color.fromCssColorString('#5ec8c8').withAlpha(0.95);
const COLOR_H2 = C.Color.fromCssColorString('#e8c84a').withAlpha(0.95);
const COLOR_H3 = C.Color.fromCssColorString('#e07a5f').withAlpha(0.95);
const COLOR_HI = C.Color.fromCssColorString('#00ff9d').withAlpha(0.98);
const COLOR_EDGE = C.Color.fromCssColorString('#5ec8c8').withAlpha(0.55);

function hopDistance(
  centerId: string | null,
  nodeKey: string,
  edges: { source: string; target: string }[]
) {
  if (!centerId) return 0;
  const centerKey = `object:${centerId}`;
  if (nodeKey === centerKey) return 0;
  const dist = new Map<string, number>([[centerKey, 0]]);
  let frontier = [centerKey];
  for (let hop = 0; hop < 3 && frontier.length; hop++) {
    const next: string[] = [];
    for (const e of edges) {
      for (const [a, b] of [
        [e.source, e.target],
        [e.target, e.source],
      ] as const) {
        if (!frontier.includes(a) || dist.has(b)) continue;
        dist.set(b, hop + 1);
        if (b === nodeKey) return hop + 1;
        next.push(b);
      }
    }
    frontier = next;
  }
  return dist.get(nodeKey) ?? 0;
}

function clearAll() {
  if (!isViewerAlive(props.viewer)) {
    drawnNodeIds = [];
    drawnEdgeIds = [];
    return;
  }
  const entities = props.viewer.entities;
  for (const id of [...drawnNodeIds, ...drawnEdgeIds]) {
    try {
      const e = entities.getById(id);
      if (e) entities.remove(e);
    } catch {
      // ignore
    }
  }
  drawnNodeIds = [];
  drawnEdgeIds = [];
}

function sync() {
  if (syncing) return;
  if (raf) cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    raf = 0;
    syncing = true;
    try {
      clearAll();
      if (!isViewerAlive(props.viewer) || !open.value || !mapVisible.value) return;

      const nodes = mapNodes.value;
      const edgesAll = mapEdges.value;
      const byKey = new Map(nodes.map((n) => [n.id, n]));
      const hi = highlightIds.value;
      const max = Math.min(nodes.length, 80);

      for (let i = 0; i < max; i++) {
        const n = nodes[i];
        const lat = n.data?.lat;
        const lng = n.data?.lng;
        if (lat == null || lng == null) continue;
        const rawId = n.id.startsWith('object:') ? n.id.slice('object:'.length) : n.id;
        const id = NODE_PREFIX + rawId;
        const isHi = hi.has(rawId) || Boolean(n.data?.center);
        const hop = hopDistance(centerId.value, n.id, edgesAll);
        const color =
          isHi || hop === 0 ? COLOR_HI : hop === 2 ? COLOR_H2 : hop >= 3 ? COLOR_H3 : COLOR_H1;
        try {
          props.viewer.entities.add({
            id,
            position: C.Cartesian3.fromDegrees(Number(lng), Number(lat), isHi ? 180 : 120),
            point: {
              pixelSize: isHi || hop === 0 ? 11 : hop >= 2 ? 7 : 8,
              color,
              outlineColor: C.Color.BLACK.withAlpha(0.45),
              outlineWidth: 1,
            },
          });
          drawnNodeIds.push(id);
        } catch {
          // ignore
        }
      }

      const edges = edgesAll.slice(0, 60);
      for (const e of edges) {
        const a = byKey.get(e.source);
        const b = byKey.get(e.target);
        const alat = a?.data?.lat;
        const alng = a?.data?.lng;
        const blat = b?.data?.lat;
        const blng = b?.data?.lng;
        if (alat == null || alng == null || blat == null || blng == null) continue;
        const id = EDGE_PREFIX + e.id;
        try {
          props.viewer.entities.add({
            id,
            polyline: {
              positions: C.Cartesian3.fromDegreesArrayHeights([
                Number(alng),
                Number(alat),
                80,
                Number(blng),
                Number(blat),
                80,
              ]),
              width: 2,
              material: COLOR_EDGE,
              clampToGround: false,
            },
          });
          drawnEdgeIds.push(id);
        } catch {
          // ignore
        }
      }
    } finally {
      syncing = false;
    }
  });
}

watch([mapNodes, mapEdges, highlightIds, open, mapVisible], sync, { deep: false });
watch(
  () => props.viewer,
  () => sync()
);

onUnmounted(() => {
  if (raf) cancelAnimationFrame(raf);
  clearAll();
});
</script>
