<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="gps-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" :class="selected.level" />
        <strong class="title">{{ t('gps.title') }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('gps.level') }}</span>
          <span class="v level" :class="selected.level">{{ levelLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('gps.pct') }}</span>
          <span class="v gotham-mono">{{ selected.pct.toFixed(1) }}%</span>
        </div>
        <div class="row">
          <span class="k">{{ t('gps.aircraft') }}</span>
          <span class="v gotham-mono">
            {{ selected.badAircraft }} / {{ selected.totalAircraft }}
          </span>
        </div>
        <div class="row">
          <span class="k">{{ t('gps.date') }}</span>
          <span class="v">{{ dash(selected.date || dataDate) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('gps.hex') }}</span>
          <span class="v gotham-mono">{{ selected.hex }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('gps.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lng.toFixed(4) }}
          </span>
        </div>
        <p class="hint">{{ t('gps.hint') }}</p>
      </div>
      <footer class="popup-foot">
        <a href="https://gpsjam.org/" target="_blank" rel="noopener noreferrer">
          {{ t('gps.viewSource') }}
        </a>
      </footer>
    </div>
    <div class="tail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { GpsInterferenceFeature } from '@/types/gpsInterference';
import { dash } from '@/types/gpsInterference';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: GpsInterferenceFeature | null;
  dataDate?: string;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useI18n();
const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

const levelLabel = computed(() => {
  if (props.selected?.level === 'high') return t('gps.levelHigh');
  if (props.selected?.level === 'medium') return t('gps.levelMedium');
  return '—';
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
    cartesian = C.Cartesian3.fromDegrees(point.lng, point.lat, 300);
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
.gps-popup {
  position: absolute;
  z-index: 25;
  transform: translate(-50%, -100%);
  pointer-events: auto;
}

.popup-card {
  width: 320px;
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
  background: #e6a23c;
}

.accent.high {
  background: #e85d5d;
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
  padding: 0.55rem 0.75rem 0.45rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.row {
  display: grid;
  grid-template-columns: minmax(72px, 6.5em) 1fr;
  gap: 0.5rem;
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

.v.level.medium {
  color: #f0b85a;
}

.v.level.high {
  color: #ff6b6b;
}

.hint {
  margin: 0.35rem 0 0;
  font-size: 10px;
  line-height: 1.4;
  color: #6a7078;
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
