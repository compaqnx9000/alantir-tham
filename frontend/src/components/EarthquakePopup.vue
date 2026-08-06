<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="quake-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" />
        <strong class="title gotham-mono">{{ quakeTitle }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('quake.location') }}</span>
          <span class="v">{{ selected.place || '—' }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('quake.depth') }}</span>
          <span class="v">{{ selected.depthKm.toFixed(1) }} {{ t('quake.unitKm') }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('quake.alert') }}</span>
          <span class="v">{{ alertText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('quake.tsunami') }}</span>
          <span class="v">{{ selected.tsunami ? t('common.yes') : t('common.no') }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('quake.felt') }}</span>
          <span class="v">{{ dashNum(selected.felt) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('quake.time') }}</span>
          <span class="v">{{ formatQuakeTime(selected.time) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('quake.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lon.toFixed(4) }}
          </span>
        </div>
      </div>
      <footer class="popup-foot" v-if="selected.url">
        <a :href="selected.url" target="_blank" rel="noopener noreferrer">
          {{ t('quake.viewUsgs') }}
        </a>
      </footer>
    </div>
    <div class="tail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { EarthquakeFeature } from '@/types/earthquake';
import { dashNum, formatQuakeTime } from '@/types/earthquake';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: EarthquakeFeature | null;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();

const { t, locale } = useI18n();

const quakeTitle = computed(() => {
  void locale.value;
  const mag = props.selected?.mag;
  if (mag == null || !Number.isFinite(mag)) return t('quake.title');
  return t('quake.titleMag').replace('{mag}', mag.toFixed(1));
});

const alertText = computed(() => {
  void locale.value;
  const a = String(props.selected?.alert || 'none').toLowerCase();
  if (a === 'green') return t('gdacs.alertGreen');
  if (a === 'yellow') return t('quake.alertYellow');
  if (a === 'orange') return t('gdacs.alertOrange');
  if (a === 'red') return t('gdacs.alertRed');
  return t('quake.alertNone');
});

const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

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
  (quake) => {
    if (!quake) {
      cartesian = null;
      anchor.value = null;
      return;
    }
    cartesian = C.Cartesian3.fromDegrees(quake.lon, quake.lat, 200);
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
.quake-popup {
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
  padding: 0.55rem 0.75rem 0.55rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.row {
  display: grid;
  grid-template-columns: minmax(88px, 7.5em) 1fr;
  gap: 0.5rem;
  align-items: baseline;
}

.k {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: #6a707a;
}

.v {
  font-size: 12px;
  color: #e8e8e8;
  text-align: right;
  min-width: 0;
  word-break: break-word;
}

.popup-foot {
  padding: 0.45rem 0.75rem 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  flex-shrink: 0;
}

.popup-foot a {
  font-size: 11px;
  letter-spacing: 0.08em;
  color: #00ff9d;
  text-decoration: none;
}

.popup-foot a:hover {
  text-decoration: underline;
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
