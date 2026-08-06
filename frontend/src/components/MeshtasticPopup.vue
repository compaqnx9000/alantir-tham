<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="mesh-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" />
        <strong class="title gotham-mono">{{ title }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('mesh.shortName') }}</span>
          <span class="v">{{ dash(selected.shortName) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.hwModel') }}</span>
          <span class="v">{{ dash(selected.hwModel) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.role') }}</span>
          <span class="v">{{ dash(selected.role) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.status') }}</span>
          <span class="v status" :class="selected.online ? 'on' : 'off'">
            {{ selected.online ? t('mesh.online') : t('mesh.offline') }}
          </span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.region') }}</span>
          <span class="v">{{ dash(selected.region) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.firmware') }}</span>
          <span class="v gotham-mono">{{ dash(selected.fwVersion) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.battery') }}</span>
          <span class="v gotham-mono">{{ batteryLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.voltage') }}</span>
          <span class="v gotham-mono">{{ voltageLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.altitude') }}</span>
          <span class="v gotham-mono">{{ altitudeLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.lastSeen') }}</span>
          <span class="v">{{ dash(selected.lastSeen) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('mesh.coords') }}</span>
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
import type { MeshtasticNodeFeature } from '@/types/meshtastic';
import { dash } from '@/types/meshtastic';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: MeshtasticNodeFeature | null;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useI18n();
const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

const title = computed(() => {
  const n = props.selected?.longName?.trim();
  return n || props.selected?.shortName || props.selected?.id || '—';
});

const batteryLabel = computed(() => {
  const v = props.selected?.batteryLevel;
  return v == null ? '—' : `${v}%`;
});

const voltageLabel = computed(() => {
  const v = props.selected?.voltage;
  return v == null ? '—' : `${v} V`;
});

const altitudeLabel = computed(() => {
  const v = props.selected?.altitude;
  return v == null ? '—' : `${v} m`;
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
.mesh-popup {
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
  background: #67e8f9;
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

.v.status.on {
  color: #5a9e6f;
}

.v.status.off {
  color: #8a9099;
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
