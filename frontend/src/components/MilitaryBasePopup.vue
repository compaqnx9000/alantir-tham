<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="base-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" />
        <strong class="title">{{ selected.name || '—' }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="close">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('base.country') }}</span>
          <span class="v">{{ dash(selected.country) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('base.branch') }}</span>
          <span class="v">{{ dash(selected.branch) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('base.operator') }}</span>
          <span class="v op">{{ dash(selected.operator) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('base.type') }}</span>
          <span class="v">{{ dash(selected.facilityType) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('base.source') }}</span>
          <span class="v">{{ dash(selected.source) }}</span>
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
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { MilitaryBase } from '@/types/militaryBase';
import { dash } from '@/types/militaryBase';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const { t } = useI18n();

const props = defineProps<{
  viewer: any;
  selected: MilitaryBase | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'open-object'): void;
}>();

const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

function close() {
  emit('close');
}

function updateAnchor() {
  if (!props.selected || !cartesian || !isViewerAlive(props.viewer)) {
    anchor.value = null;
    return;
  }
  const scene = props.viewer.scene;
  // Hide when behind the globe in 3D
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
  // Position popup above the point (tail points down to marker)
  anchor.value = { x: win.x, y: win.y - 12 };
}

watch(
  () => props.selected,
  (base) => {
    if (!base) {
      cartesian = null;
      anchor.value = null;
      return;
    }
    cartesian = C.Cartesian3.fromDegrees(base.lng, base.lat, 200);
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
.base-popup {
  position: absolute;
  z-index: 25;
  transform: translate(-50%, -100%);
  pointer-events: auto;
}

.popup-card {
  width: 260px;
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
  background: #e85d5d;
  border-radius: 1px;
  flex-shrink: 0;
}

.title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: #e8e8e8;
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
  margin: 0;
  font-size: 14px;
  line-height: 1;
}

.close:hover {
  color: #e8e8e8;
}

.popup-body {
  padding: 0.55rem 0.75rem 0.7rem;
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
  gap: 0.75rem;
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
}

.v.op {
  color: #3dff9a;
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
