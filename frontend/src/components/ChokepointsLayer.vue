<template>
  <ChokepointPopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    @close="selected = null"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import {
  chokeRiskStatusKey,
  CHOKE_RISK_FILTER_KEYS,
  CHOKE_STATUS_COLORS,
  type ChokeRiskStatusKey,
  useOverlaysStore,
} from '@/stores/overlays';
import type { ChokepointFeature } from '@/types/chokepoint';
import { isViewerAlive } from '@/utils/cesium';
import { publicUrl } from '@/utils/publicUrl';
import ChokepointPopup from '@/components/ChokepointPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const DATA_URL = publicUrl('data/chokepoints.json');
const overlays = useOverlaysStore();

const selected = ref<ChokepointFeature | null>(null);
let points: ChokepointFeature[] = [];
let loadPromise: Promise<void> | null = null;
let primitives: any = null;
let handler: any = null;
let loaded = false;

function rebuildFacets() {
  const regions = new Set<string>();
  const statuses = new Set<ChokeRiskStatusKey>();
  for (const p of points) {
    const r = (p.region || '').trim();
    if (r) regions.add(r);
    const sk = chokeRiskStatusKey(p.status);
    if (sk) statuses.add(sk);
  }
  overlays.setChokeFacets({
    regions: [...regions].sort((a, b) => a.localeCompare(b)),
    statuses: CHOKE_RISK_FILTER_KEYS.filter((k) => statuses.has(k)),
  });
}

function passesFilter(p: ChokepointFeature): boolean {
  const s = overlays.chokeSettings;
  if (s.statuses.length) {
    const sk = chokeRiskStatusKey(p.status);
    if (!sk || !s.statuses.includes(sk)) return false;
  }
  if (s.regions.length) {
    const r = (p.region || '').trim();
    if (!r || !s.regions.includes(r)) return false;
  }
  return true;
}

function colorForPoint(p: ChokepointFeature): string {
  const sk = chokeRiskStatusKey(p.status);
  return sk ? CHOKE_STATUS_COLORS[sk] : CHOKE_STATUS_COLORS.NORMAL;
}

async function ensureData() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`Failed to load chokepoints (${res.status})`);
    const raw = await res.json();
    const list = (Array.isArray(raw) ? raw : raw.data || []) as any[];
    points = list
      .map((p, index) => {
        const lat = Number(p.lat);
        const lng = Number(p.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const widthKm = Number(p.widthKm);
        const dailyTransits = Number(p.dailyTransits);
        const oilFlowMbpd = Number(p.oilFlowMbpd);
        const globalOilPct = Number(p.globalOilPct);
        return {
          id: String(p.id || `choke-${index}`),
          name: String(p.name || '—'),
          region: String(p.region || ''),
          widthKm: Number.isFinite(widthKm) ? widthKm : null,
          annualTonnage: String(p.annualTonnage || ''),
          dailyTransits: Number.isFinite(dailyTransits) ? dailyTransits : null,
          oilFlowMbpd: Number.isFinite(oilFlowMbpd) ? oilFlowMbpd : null,
          globalOilPct: Number.isFinite(globalOilPct) ? globalOilPct : null,
          notes: String(p.notes || ''),
          status: String(p.status || ''),
          congestion: String(p.congestion || ''),
          riskFactors: Array.isArray(p.riskFactors)
            ? p.riskFactors.map((r: unknown) => String(r))
            : [],
          lat,
          lng,
        } as ChokepointFeature;
      })
      .filter(Boolean) as ChokepointFeature[];
    rebuildFacets();
    loaded = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function clearPrimitives() {
  if (!isViewerAlive(props.viewer)) {
    primitives = null;
    return;
  }
  if (primitives) {
    try {
      props.viewer.scene.primitives.remove(primitives);
    } catch {
      // ignore
    }
    primitives = null;
  }
}

function showPrimitives() {
  if (!isViewerAlive(props.viewer) || !points.length) return;
  clearPrimitives();

  const size = Math.max(3, Math.min(18, Number(overlays.chokeSettings.pixelSize) || 8));
  const collection = new C.PointPrimitiveCollection();

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!passesFilter(p)) continue;
    const css = colorForPoint(p);
    collection.add({
      position: C.Cartesian3.fromDegrees(p.lng, p.lat, 200),
      pixelSize: size,
      color: C.Color.fromCssColorString(css).withAlpha(0.25),
      outlineColor: C.Color.fromCssColorString(css),
      outlineWidth: 2,
      id: { overlayType: 'chokepoint', index: i },
    });
  }

  primitives = props.viewer.scene.primitives.add(collection);

  if (selected.value && !passesFilter(selected.value)) {
    selected.value = null;
  }
}

async function syncLayer(on: boolean) {
  if (!on) {
    selected.value = null;
    clearPrimitives();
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
  if (!overlays.enabled.choke || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'chokepoint') return;
  const point = points[id.index];
  if (point) selected.value = point;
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
  () => overlays.enabled.choke,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.chokeSettingsRevision,
  () => {
    if (!overlays.enabled.choke || !loaded) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.choke) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  selected.value = null;
  clearPrimitives();
  points = [];
  loaded = false;
});
</script>
