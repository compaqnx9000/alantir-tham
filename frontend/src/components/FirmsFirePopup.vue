<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="firms-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" />
        <strong class="title gotham-mono">{{ t('fire.title') }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('fire.acquired') }}</span>
          <span class="v gotham-mono">{{ formatAcqTime(selected.acqDate, selected.acqTime) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('fire.frp') }}</span>
          <span class="v gotham-mono">{{ frpLabel(selected.frp) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('fire.brightness') }}</span>
          <span class="v gotham-mono">{{ brightLabel(selected.brightness) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('fire.confidence') }}</span>
          <span class="v">{{ confText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('fire.dayNight') }}</span>
          <span class="v">{{ dayNightText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('fire.instrument') }}</span>
          <span class="v gotham-mono">{{ dash(selected.instrument) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('fire.satellite') }}</span>
          <span class="v gotham-mono">{{ satText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('fire.version') }}</span>
          <span class="v gotham-mono">{{ dash(selected.version) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('fire.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lng.toFixed(4) }}
          </span>
        </div>
      </div>
      <footer class="popup-foot">
        <button type="button" class="obj-btn" @click="emit('open-object')">
          {{ t('popup.openObject') }}
        </button>
      </footer>
    </div>
    <div class="tail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { FirmsFireFeature } from '@/types/firmsFire';
import { dash, formatAcqTime } from '@/types/firmsFire';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: FirmsFireFeature | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'open-object'): void;
}>();

const { t, locale } = useI18n();
const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

function frpLabel(v: number | null) {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v.toFixed(2)} MW`;
}

function brightLabel(v: number | null) {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v.toFixed(2)} K`;
}

const confText = computed(() => {
  void locale.value;
  const c = String(props.selected?.confidence || '').trim().toLowerCase();
  if (!c) return '—';
  if (c === 'h' || c === 'high') return t('fire.confHigh');
  if (c === 'n' || c === 'nominal') return t('fire.confNominal');
  if (c === 'l' || c === 'low') return t('fire.confLow');
  return c;
});

const dayNightText = computed(() => {
  void locale.value;
  const v = String(props.selected?.daynight || '').trim().toUpperCase();
  if (v === 'D') return t('fire.day');
  if (v === 'N') return t('fire.night');
  return v || '—';
});

const satText = computed(() => {
  void locale.value;
  const s = String(props.selected?.satellite || '').toUpperCase();
  if (s === 'N') return t('fire.satNpp');
  if (s === 'J' || s === '1') return t('fire.satNoaa20');
  if (s === '2') return t('fire.satNoaa21');
  return dash(props.selected?.satellite);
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
  (fire) => {
    if (!fire) {
      cartesian = null;
      anchor.value = null;
      return;
    }
    cartesian = C.Cartesian3.fromDegrees(fire.lng, fire.lat, 200);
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
.firms-popup {
  position: absolute;
  z-index: 25;
  transform: translate(-50%, -100%);
  pointer-events: auto;
}

.popup-card {
  width: 300px;
  box-sizing: border-box;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

.popup-head {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 40px;
  padding: 0 0.7rem;
  background: #0c0e12;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.accent {
  width: 3px;
  height: 14px;
  border-radius: 1px;
  flex-shrink: 0;
  background: #ff6b35;
}

.title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: #e8e8e8;
  letter-spacing: 0.04em;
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
  padding: 0;
  font-size: 14px;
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

.popup-foot {
  padding: 0.45rem 0.75rem 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.obj-btn {
  width: 100%;
  border: 1px solid rgba(212, 160, 23, 0.4);
  background: rgba(212, 160, 23, 0.08);
  color: #d4a017;
  font-size: 11px;
  letter-spacing: 0.1em;
  padding: 0.4rem 0.5rem;
  cursor: pointer;
}

.obj-btn:hover {
  background: rgba(212, 160, 23, 0.16);
}

.row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.85rem;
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
