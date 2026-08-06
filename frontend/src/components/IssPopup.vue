<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="iss-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" />
        <strong class="title gotham-mono">{{ selected.name || 'ISS' }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('iss.norad') }}</span>
          <span class="v gotham-mono">{{ selected.noradId }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('iss.latLng') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(3) }}, {{ selected.lng.toFixed(3) }}
          </span>
        </div>
        <div class="row">
          <span class="k">{{ t('iss.altitude') }}</span>
          <span class="v gotham-mono">{{ selected.altKm.toFixed(1) }} km</span>
        </div>
        <div class="row">
          <span class="k">{{ t('iss.velocity') }}</span>
          <span class="v gotham-mono">
            {{
              selected.velocityKmS != null
                ? `${selected.velocityKmS.toFixed(2)} km/s`
                : '—'
            }}
          </span>
        </div>
        <div class="row">
          <span class="k">{{ t('iss.tleEpoch') }}</span>
          <span class="v gotham-mono">{{ selected.epoch || '—' }}</span>
        </div>
      </div>
      <footer class="popup-foot">
        <button type="button" class="track-btn" @click="emit('toggle-track', !trackOn)">
          {{ trackOn ? t('iss.hideTrack') : t('iss.showTrack') }}
        </button>
      </footer>
    </div>
    <div class="tail" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { IssFeature } from '@/types/iss';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: IssFeature | null;
  trackOn: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'toggle-track', on: boolean): void;
}>();

const { t } = useI18n();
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
  (point) => {
    if (!point) {
      cartesian = null;
      anchor.value = null;
      return;
    }
    cartesian = C.Cartesian3.fromDegrees(point.lng, point.lat, point.altKm * 1000);
    updateAnchor();
  },
  { immediate: true, deep: true }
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
.iss-popup {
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
  background: #67e8f9;
}

.title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: #e8e8e8;
  letter-spacing: 0.04em;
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
  padding: 0;
  font-size: 14px;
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
}

.k {
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #6a7078;
}

.v {
  font-size: 12px;
  color: #d0d4d8;
}

.popup-foot {
  padding: 0.45rem 0.75rem 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.track-btn {
  width: 100%;
  border: 1px solid rgba(103, 232, 249, 0.35);
  background: rgba(103, 232, 249, 0.08);
  color: #a5f3fc;
  font-size: 10px;
  letter-spacing: 0.1em;
  padding: 0.4rem 0.5rem;
  cursor: pointer;
  border-radius: 4px;
}

.track-btn:hover {
  background: rgba(103, 232, 249, 0.16);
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
