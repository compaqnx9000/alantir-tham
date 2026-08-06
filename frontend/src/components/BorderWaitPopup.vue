<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="border-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" :class="delayClass" />
        <strong class="title">{{ title }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('border.status') }}</span>
          <span class="v">{{ dash(selected.portStatus) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('border.hours') }}</span>
          <span class="v">{{ dash(selected.hours) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('border.passenger') }}</span>
          <span class="v" :class="delayClass">{{ delayLabel(selected.passengerDelayMin) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('border.passengerStatus') }}</span>
          <span class="v">{{ dash(selected.passengerStatus) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('border.commercial') }}</span>
          <span class="v">{{ delayLabel(selected.commercialDelayMin) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('border.lanes') }}</span>
          <span class="v gotham-mono">
            {{
              selected.passengerLanesOpen != null
                ? String(selected.passengerLanesOpen)
                : '—'
            }}
          </span>
        </div>
        <div class="row">
          <span class="k">{{ t('border.asOf') }}</span>
          <span class="v gotham-mono">{{ dash(selected.asOf) }}</span>
        </div>
        <div class="row" v-if="selected.constructionNotice">
          <span class="k">{{ t('border.notice') }}</span>
          <span class="v notice">{{ selected.constructionNotice }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('border.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lng.toFixed(4) }}
          </span>
        </div>
      </div>
      <footer class="popup-foot">
        <a href="https://bwt.cbp.gov/" target="_blank" rel="noopener noreferrer">
          {{ t('border.viewCbp') }}
        </a>
      </footer>
    </div>
    <div class="tail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { BorderWaitFeature } from '@/types/borderWait';
import { dash } from '@/types/borderWait';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: BorderWaitFeature | null;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useI18n();
const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

const title = computed(() => {
  const s = props.selected;
  if (!s) return '';
  if (s.crossingName && s.crossingName !== s.portName) {
    return `${s.portName} · ${s.crossingName}`;
  }
  return s.portName || '—';
});

const delayClass = computed(() => {
  const d = props.selected?.delayMin;
  if (d == null) return 'unknown';
  if (d >= 60) return 'red';
  if (d >= 30) return 'orange';
  if (d > 0) return 'yellow';
  return 'green';
});

function delayLabel(min: number | null) {
  if (min == null) return '—';
  if (min <= 0) return t('border.noDelay');
  return t('border.delayMin').replace('{n}', String(min));
}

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
.border-popup {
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
  background: #5a9e6f;
}

.accent.yellow {
  background: #e6c84a;
}

.accent.orange {
  background: #e6a23c;
}

.accent.red {
  background: #e85d5d;
}

.accent.unknown {
  background: #8ab4ff;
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
  word-break: break-word;
}

.v.green {
  color: #6bcf8e;
}

.v.yellow {
  color: #e6c84a;
}

.v.orange {
  color: #f0b85a;
}

.v.red {
  color: #ff6b6b;
}

.v.notice {
  font-size: 11px;
  color: #b0b6be;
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
