<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="displace-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" :class="typeClass" />
        <strong class="title">{{ title }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('displace.figure') }}</span>
          <span class="v figure" :class="typeClass">{{ figureLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('displace.period') }}</span>
          <span class="v">{{ periodLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('displace.cause') }}</span>
          <span class="v">{{ causeLabel }}</span>
        </div>
        <div class="row" v-if="selected.eventName">
          <span class="k">{{ t('displace.event') }}</span>
          <span class="v">{{ selected.eventName }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('displace.updated') }}</span>
          <span class="v">{{ dash(selected.reportDate?.slice(0, 10)) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('displace.source') }}</span>
          <span class="v">{{ dash(selected.source) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('displace.coords') }}</span>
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
import type { DisplacementFeature } from '@/types/displacement';
import { dash, formatDisplacementRange } from '@/types/displacement';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: DisplacementFeature | null;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();

const { t, locale } = useI18n();
const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

const title = computed(() => {
  const s = props.selected;
  if (!s) return '';
  return s.country || s.iso3 || s.eventName || '—';
});

const typeClass = computed(() => {
  const t0 = (props.selected?.displacementType || '').toLowerCase();
  if (t0.includes('conflict') || t0.includes('violence')) return 'conflict';
  if (t0.includes('disaster')) return 'disaster';
  return 'other';
});

const figureLabel = computed(() => {
  void locale.value;
  const n = props.selected?.figure;
  if (n == null || !Number.isFinite(n)) return '—';
  if (locale.value === 'zh') {
    if (n >= 10000) {
      const wan = n / 10000;
      const text = Number.isInteger(wan) ? String(wan) : wan.toFixed(1);
      return t('displace.figureWan').replace('{n}', text);
    }
    return t('displace.figurePeople').replace('{n}', n.toLocaleString('zh-CN'));
  }
  return t('displace.figurePeople').replace('{n}', n.toLocaleString('en-US'));
});

const periodLabel = computed(() =>
  formatDisplacementRange(props.selected?.startDate, props.selected?.endDate)
);

const causeLabel = computed(() => {
  void locale.value;
  const s = props.selected;
  if (!s) return '—';
  const type = (s.displacementType || '').toLowerCase();
  let cause = s.displacementType;
  if (type.includes('conflict') || type.includes('violence')) {
    cause = t('displace.causeConflict');
  } else if (type.includes('disaster')) {
    cause = t('displace.causeDisaster');
  } else if (type.includes('develop')) {
    cause = t('displace.causeDevelopment');
  }
  const detail = [s.subcategory, s.subtype, s.category].map((x) => x?.trim()).filter(Boolean);
  if (detail.length) return `${cause} — ${detail.join(' / ')}`;
  return cause || '—';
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
.displace-popup {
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
  background: #c8b06a;
}

.accent.conflict {
  background: #e85d5d;
}

.accent.disaster {
  background: #e6a23c;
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
  padding: 0.55rem 0.75rem 0.7rem;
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

.v.figure.conflict {
  color: #ff6b6b;
  font-weight: 600;
}

.v.figure.disaster {
  color: #f0b85a;
  font-weight: 600;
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
