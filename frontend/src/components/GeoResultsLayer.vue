<template>
  <!-- Lightweight proximity markers — points only (no labels/billboards). -->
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
const { results, panelOpen } = storeToRefs(geo);

const ENTITY_PREFIX = 'geo-nearby-';
let drawnIds: string[] = [];
let raf = 0;
let syncing = false;

const COLOR_FRESH = C.Color.fromCssColorString('#00ff9d').withAlpha(0.92);
const COLOR_STALE = C.Color.fromCssColorString('#c4a35a').withAlpha(0.92);

function clearMarkers() {
  if (!isViewerAlive(props.viewer)) {
    drawnIds = [];
    return;
  }
  const entities = props.viewer.entities;
  for (const id of drawnIds) {
    try {
      const e = entities.getById(id);
      if (e) entities.remove(e);
    } catch {
      // ignore
    }
  }
  drawnIds = [];
}

function ageHours(iso: string | undefined) {
  if (!iso) return Infinity;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return Infinity;
  return (Date.now() - t) / 3_600_000;
}

/**
 * Keep Cesium cost tiny: PointGraphics only.
 * Labels/billboards + deep watch previously made the whole COP (incl. DOM scroll) hitch.
 */
function syncMarkers() {
  if (syncing) return;
  if (raf) cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    raf = 0;
    syncing = true;
    try {
      clearMarkers();
      if (!isViewerAlive(props.viewer) || !panelOpen.value) return;
      const rows = results.value;
      // Cap markers — list can show more; map only needs a glanceable subset.
      const max = Math.min(rows.length, 30);
      for (let i = 0; i < max; i++) {
        const row = rows[i];
        if (row.lat == null || row.lng == null) continue;
        const id = ENTITY_PREFIX + row.id;
        const stale = ageHours(row.lastSeen) > 6;
        try {
          props.viewer.entities.add({
            id,
            position: C.Cartesian3.fromDegrees(row.lng, row.lat, 120),
            point: {
              pixelSize: row.type === 'vessel' ? 9 : 8,
              color: stale ? COLOR_STALE : COLOR_FRESH,
              outlineColor: C.Color.BLACK.withAlpha(0.4),
              outlineWidth: 1,
            },
          });
          drawnIds.push(id);
        } catch {
          // ignore
        }
      }
      try {
        props.viewer.scene?.requestRender?.();
      } catch {
        // ignore
      }
    } finally {
      syncing = false;
    }
  });
}

// Shallow: only when result set identity / length changes — not deep prop churn.
watch(
  () => [panelOpen.value, results.value.length, results.value[0]?.id, props.viewer] as const,
  syncMarkers
);

onUnmounted(() => {
  if (raf) cancelAnimationFrame(raf);
  clearMarkers();
});
</script>
