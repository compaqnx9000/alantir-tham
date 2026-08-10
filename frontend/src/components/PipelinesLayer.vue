<template>
  <PipelinePopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    @close="clearSelection"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore } from '@/stores/overlays';
import type { PipelineFeature } from '@/types/pipeline';
import { PIPELINE_COLORS } from '@/types/pipeline';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';
import PipelinePopup from '@/components/PipelinePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/pipelines.json');
const overlays = useOverlaysStore();

const selected = ref<PipelineFeature | null>(null);
let pipelines: PipelineFeature[] = [];
let loadPromise: Promise<void> | null = null;
let dataSource: any = null;
let handler: any = null;
let loaded = false;
let selectedEntity: any = null;

function lineColor(type?: string) {
  const { color, opacity, colorByType } = overlays.pipelinesSettings;
  const alpha = Math.max(0.1, Math.min(1, (Number(opacity) || 90) / 100));
  if (!colorByType) {
    return C.Color.fromCssColorString(color || PIPELINE_COLORS.gas).withAlpha(alpha);
  }
  const t = String(type || 'gas').toLowerCase();
  const hex = t === 'oil' ? PIPELINE_COLORS.oil : PIPELINE_COLORS.gas;
  return C.Color.fromCssColorString(hex).withAlpha(alpha);
}

function applyEntityColor(entity: any, color: any, width = 3) {
  if (!entity?.polyline) return;
  entity.polyline.material = color;
  entity.polyline.width = width;
}

function clearSelection() {
  if (selectedEntity) {
    applyEntityColor(
      selectedEntity,
      lineColor(String(selectedEntity.pipelineType || 'gas')),
      3
    );
    selectedEntity = null;
  }
  selected.value = null;
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load pipelines (${res.status})`);
    const raw = await res.json();
    const list = (Array.isArray(raw) ? raw : raw.data || []) as any[];
    pipelines = list
      .map((p, index) => {
        const points = Array.isArray(p.points) ? p.points : [];
        if (points.length < 2) return null;
        return {
          id: String(p.id || `pipeline-${index}`),
          name: String(p.name || '—'),
          type: String(p.type || 'gas'),
          status: String(p.status || ''),
          capacity: String(p.capacity || ''),
          length: String(p.length || ''),
          operator: String(p.operator || ''),
          countries: Array.isArray(p.countries)
            ? p.countries.map((c: unknown) => String(c))
            : [],
          points: points as number[][],
        } as PipelineFeature;
      })
      .filter(Boolean) as PipelineFeature[];
    loaded = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function clearPipelines() {
  clearSelection();
  if (!isViewerAlive(props.viewer)) {
    dataSource = null;
    return;
  }
  if (dataSource) {
    try {
      props.viewer.dataSources.remove(dataSource, true);
    } catch {
      // ignore
    }
    dataSource = null;
  }
}

/** Update color/opacity in place while dragging the slider. */
function applyAppearance() {
  if (!dataSource) return;
  const entities = dataSource.entities?.values;
  if (!entities?.length) return;
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    if (entity === selectedEntity) continue;
    applyEntityColor(entity, lineColor(String(entity.pipelineType || 'gas')), 3);
  }
}

function showPipelines() {
  if (!isViewerAlive(props.viewer) || !pipelines.length) return;
  clearPipelines();

  const ds = new C.CustomDataSource('pipelines');
  for (let i = 0; i < pipelines.length; i++) {
    const p = pipelines[i];
    const flat: number[] = [];
    for (const pt of p.points) {
      const lng = Number(pt[0]);
      const lat = Number(pt[1]);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
      flat.push(lng, lat);
    }
    if (flat.length < 4) continue;

    const entity = ds.entities.add({
      id: `pipeline-${p.id}`,
      polyline: {
        positions: C.Cartesian3.fromDegreesArray(flat),
        width: 3,
        material: lineColor(p.type),
        clampToGround: true,
        arcType: C.ArcType.GEODESIC,
      },
    });
    entity.overlayType = 'pipeline';
    entity.pipelineIndex = i;
    entity.pipelineType = p.type;
  }

  props.viewer.dataSources.add(ds);
  dataSource = ds;
}

async function syncLayer(on: boolean) {
  if (!on) {
    clearPipelines();
    return;
  }
  try {
    await ensureData();
    showPipelines();
  } catch (err) {
    console.warn(err);
  }
}

function selectPipeline(index: number, entity: any) {
  if (selectedEntity && selectedEntity !== entity) {
    applyEntityColor(
      selectedEntity,
      lineColor(String(selectedEntity.pipelineType || 'gas')),
      3
    );
  }
  selectedEntity = entity;
  applyEntityColor(entity, C.Color.fromCssColorString(PIPELINE_COLORS.selected), 4);
  selected.value = pipelines[index] || null;
}

function onLeftClick(click: any) {
  if (!overlays.enabled.pipelines || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const entity = picked?.id;
  if (!entity || entity.overlayType !== 'pipeline') return;
  const index = Number(entity.pipelineIndex);
  if (!Number.isFinite(index)) return;
  selectPipeline(index, entity);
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
  () => overlays.enabled.pipelines,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.pipelinesSettingsRevision,
  () => {
    if (!overlays.enabled.pipelines || !loaded) return;
    if (dataSource) applyAppearance();
    else showPipelines();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.pipelines) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  clearPipelines();
  pipelines = [];
  loaded = false;
});
</script>
