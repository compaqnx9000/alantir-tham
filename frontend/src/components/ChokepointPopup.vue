<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="choke-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" />
        <strong class="title gotham-mono">{{ selected.name || '—' }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('choke.region') }}</span>
          <span class="v">{{ dash(selected.region) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('choke.width') }}</span>
          <span class="v">{{ widthLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('choke.annualTonnage') }}</span>
          <span class="v">{{ dash(selected.annualTonnage) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('choke.dailyTransits') }}</span>
          <span class="v">{{ dash(selected.dailyTransits) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('choke.oilFlow') }}</span>
          <span class="v">{{ oilFlowLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('choke.globalOil') }}</span>
          <span class="v">{{ oilPctLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('choke.status') }}</span>
          <span class="v status">{{ statusText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('choke.congestion') }}</span>
          <span class="v">{{ congestionText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('choke.risk') }}</span>
          <span class="v">{{ riskLabel }}</span>
        </div>
        <div class="row notes" v-if="selected.notes">
          <span class="k">{{ t('choke.notes') }}</span>
          <span class="v">{{ selected.notes }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('choke.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lng.toFixed(4) }}
          </span>
        </div>
      </div>
    </div>
    <div class="tail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { ChokepointFeature } from '@/types/chokepoint';
import { dash } from '@/types/chokepoint';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: ChokepointFeature | null;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();

const { t, locale } = useI18n();
const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

const widthLabel = computed(() => {
  void locale.value;
  const w = props.selected?.widthKm;
  return w == null ? '—' : `${w} ${t('quake.unitKm')}`;
});

const oilFlowLabel = computed(() => {
  void locale.value;
  const v = props.selected?.oilFlowMbpd;
  return v == null ? '—' : `${v} ${t('choke.unitMbpd')}`;
});

const oilPctLabel = computed(() => {
  const v = props.selected?.globalOilPct;
  return v == null ? '—' : `${v}%`;
});

const statusText = computed(() => {
  void locale.value;
  const raw = String(props.selected?.status || '').trim();
  if (!raw) return '—';
  const key = raw.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const hit = t(`choke.statusVal.${key}`, '\u0000');
  return hit && hit !== '\u0000' ? hit : raw;
});

const congestionText = computed(() => {
  void locale.value;
  const raw = String(props.selected?.congestion || '').trim();
  if (!raw) return '—';
  const key = raw.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const hit = t(`choke.congVal.${key}`, '\u0000');
  return hit && hit !== '\u0000' ? hit : raw;
});

const riskLabel = computed(() => {
  const factors = props.selected?.riskFactors;
  if (!factors?.length) return '—';
  return factors.join('; ');
});

function updateAnchor() {
  if (!props.selected || !cartesian || !isViewerAlive(props.viewer)) {
    anchor.value = null;
    return;
  }
  const scene = props.viewer.scene;
  if (scene.mode === C.SceneMode.SCENE3D) {
    const occluder = new C.EllipsoidalOccluder(
      C.Ellipsoid.WGS84,
      scene.camera.positionWC
    );
    if (!occluder.isPointVisible(cartesian)) {
      anchor.value = null;
      return;
    }
  }
  const win = C.SceneTransforms.worldToWindowCoordinates(scene, cartesian);
  if (!win) {
    anchor.value = null;
    return;
  }
  anchor.value = { x: win.x, y: win.y - 12 };
}

watch(
  () => props.selected,
  (point) => {
    if (!point) {
      cartesian = null;
      anchor.value = null;
      return;
    }
    cartesian = C.Cartesian3.fromDegrees(point.lng, point.lat, 200);
    updateAnchor();
  },
  { immediate: true }
);

onMounted(() => {
  if (!isViewerAlive(props.viewer)) return;
  const cb = () => updateAnchor();
  props.viewer.scene.postRender.addEventListener(cb);
  removePostRender = () => {
    try {
      props.viewer.scene.postRender.removeEventListener(cb);
    } catch {
      // ignore
    }
  };
});

onUnmounted(() => {
  removePostRender?.();
  removePostRender = null;
});
</script>

<style scoped>
.choke-popup {
  position: absolute;
  z-index: 25;
  transform: translate(-50%, -100%);
  pointer-events: auto;
}

.popup-card {
  width: 340px;
  box-sizing: border-box;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.popup-head {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 40px;
  padding: 0 0.7rem;
  background: #0c0e12;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  flex-shrink: 0;
}

.accent {
  width: 3px;
  height: 14px;
  background: #e6a23c;
  border-radius: 1px;
  flex-shrink: 0;
}

.title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: #e8e8e8;
  letter-spacing: 0.04em;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.close {
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: #7a8088;
  cursor: pointer;
  flex-shrink: 0;
  padding: 0;
  font-size: 14px;
  line-height: 1;
}

.close:hover {
  color: #e8e8e8;
}

.popup-body {
  padding: 0.65rem 0.85rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.85rem;
}

.row.notes {
  align-items: flex-start;
}

.k {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: #6a707a;
  flex-shrink: 0;
}

.v {
  font-size: 12px;
  color: #e8e8e8;
  text-align: right;
  min-width: 0;
}

.v.status {
  color: #e6a23c;
}

.tail {
  width: 0;
  height: 0;
  margin: 0 auto;
  border-left: 7px solid transparent;
  border-right: 7px solid transparent;
  border-top: 8px solid #12151a;
  filter: drop-shadow(0 1px 0 rgba(255, 255, 255, 0.12));
}
</style>
