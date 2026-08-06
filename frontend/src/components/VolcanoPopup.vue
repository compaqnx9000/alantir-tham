<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="volcano-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" :class="alertClass" />
        <strong class="title gotham-mono">{{ selected.name || 'Volcano' }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('volcano.alert') }}</span>
          <span class="v alert" :class="alertClass">{{ alertLevelLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('volcano.country') }}</span>
          <span class="v">{{ countryLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('volcano.glide') }}</span>
          <span class="v gotham-mono">{{ dash(selected.glide) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('volcano.source') }}</span>
          <span class="v">{{ dash(selected.source) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('volcano.severity') }}</span>
          <span class="v">{{ dash(selected.severitytext) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('volcano.from') }}</span>
          <span class="v">{{ formatVolcanoDate(selected.fromdate) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('volcano.to') }}</span>
          <span class="v">{{ formatVolcanoDate(selected.todate) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('volcano.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lng.toFixed(4) }}
          </span>
        </div>
      </div>
      <footer class="popup-foot" v-if="selected.reportUrl">
        <a :href="selected.reportUrl" target="_blank" rel="noopener noreferrer">
          {{ t('volcano.viewGdacs') }}
        </a>
      </footer>
    </div>
    <div class="tail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { VolcanoFeature } from '@/types/volcano';
import { dash, formatVolcanoDate } from '@/types/volcano';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: VolcanoFeature | null;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useI18n();
const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

const alertClass = computed(() => {
  const a = (props.selected?.alertlevel || '').toLowerCase();
  if (a === 'red') return 'red';
  if (a === 'orange') return 'orange';
  return 'green';
});

const alertLevelLabel = computed(() => {
  const a = (props.selected?.alertlevel || '').toLowerCase();
  if (a === 'red') return t('gdacs.alertRed');
  if (a === 'orange') return t('gdacs.alertOrange');
  if (a === 'green') return t('gdacs.alertGreen');
  return dash(props.selected?.alertlevel);
});

const countryLabel = computed(() => {
  const c = props.selected?.country;
  const iso = props.selected?.iso3;
  if (c && iso) return `${c} (${iso})`;
  return dash(c || iso);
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
.volcano-popup {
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
  border-radius: 1px;
  flex-shrink: 0;
  background: #c45c26;
}

.accent.orange {
  background: #e6a23c;
}

.accent.red {
  background: #e85d5d;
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
  padding: 0.55rem 0.75rem 0.65rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.row {
  display: grid;
  grid-template-columns: 96px 1fr;
  gap: 0.5rem;
  align-items: baseline;
}

.k {
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #6a7078;
}

.v {
  font-size: 12px;
  color: #d0d4d8;
  word-break: break-word;
}

.v.alert.green {
  color: #6bcf8e;
}

.v.alert.orange {
  color: #f0b85a;
}

.v.alert.red {
  color: #ff6b6b;
}

.popup-foot {
  padding: 0.45rem 0.75rem 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.popup-foot a {
  font-size: 11px;
  letter-spacing: 0.08em;
  color: #8ab4ff;
  text-decoration: none;
}

.popup-foot a:hover {
  color: #b0ccff;
}

.tail {
  width: 10px;
  height: 10px;
  margin: -1px auto 0;
  background: #12151a;
  border-right: 1px solid rgba(255, 255, 255, 0.12);
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  transform: rotate(45deg);
}
</style>
