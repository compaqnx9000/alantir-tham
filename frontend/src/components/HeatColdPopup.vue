<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="heat-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" :class="selected.kind" />
        <strong class="title gotham-mono">{{ selected.event || t('heat.fallback') }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('heat.severity') }}</span>
          <span class="v">{{ dash(selected.severity) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('heat.urgency') }}</span>
          <span class="v">{{ dash(selected.urgency) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('heat.certainty') }}</span>
          <span class="v">{{ dash(selected.certainty) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('heat.area') }}</span>
          <span class="v">{{ dash(selected.areaDesc) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('heat.sender') }}</span>
          <span class="v">{{ dash(selected.senderName) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('heat.onset') }}</span>
          <span class="v">{{ formatAlertTime(selected.onset) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('heat.ends') }}</span>
          <span class="v">{{ formatAlertTime(selected.ends || selected.expires) }}</span>
        </div>
        <div class="row notes" v-if="selected.headline">
          <span class="k">{{ t('heat.headline') }}</span>
          <span class="v">{{ selected.headline }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('heat.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lng.toFixed(4) }}
          </span>
        </div>
      </div>
      <footer class="popup-foot" v-if="selected.web">
        <a :href="selected.web" target="_blank" rel="noopener noreferrer">
          {{ t('heat.viewNws') }}
        </a>
      </footer>
    </div>
    <div class="tail" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { HeatColdFeature } from '@/types/heatCold';
import { dash, formatAlertTime } from '@/types/heatCold';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: HeatColdFeature | null;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();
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
.heat-popup {
  position: absolute;
  z-index: 25;
  transform: translate(-50%, -100%);
  pointer-events: auto;
}

.popup-card {
  width: 360px;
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
  background: #5dade2;
}

.accent.heat {
  background: #e85d5d;
}

.accent.cold {
  background: #5dade2;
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
  display: grid;
  grid-template-columns: minmax(72px, 6.5em) 1fr;
  gap: 0.5rem;
  align-items: baseline;
}

.row.notes {
  align-items: flex-start;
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
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.popup-foot {
  padding: 0.55rem 0.85rem 0.7rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.popup-foot a {
  font-size: 11px;
  letter-spacing: 0.06em;
  color: #5dade2;
  text-decoration: none;
}

.popup-foot a:hover {
  color: #8ec8f0;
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
