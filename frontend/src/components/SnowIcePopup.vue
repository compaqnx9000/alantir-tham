<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="snow-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" />
        <strong class="title gotham-mono">{{ selected.title || t('snow.fallback') }}</strong>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('snow.category') }}</span>
          <span class="v">{{ categoriesLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('snow.date') }}</span>
          <span class="v">{{ formatSnowIceDate(selected.date) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('snow.magnitude') }}</span>
          <span class="v gotham-mono">{{ magnitudeLabel }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('snow.sources') }}</span>
          <span class="v">{{ sourcesLabel }}</span>
        </div>
        <div class="row" v-if="selected.description">
          <span class="k">{{ t('snow.notes') }}</span>
          <span class="v">{{ selected.description }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('snow.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lng.toFixed(4) }}
          </span>
        </div>
      </div>
      <footer class="popup-foot" v-if="selected.link">
        <a :href="selected.link" target="_blank" rel="noopener noreferrer">
          {{ t('snow.viewEonet') }}
        </a>
      </footer>
    </div>
    <div class="tail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { SnowIceFeature } from '@/types/snowIce';
import { formatSnowIceDate } from '@/types/snowIce';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: SnowIceFeature | null;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();
const { t } = useI18n();

const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

const categoriesLabel = computed(() => {
  const list = props.selected?.categories;
  if (!list?.length) return '—';
  return list.join(', ');
});

const sourcesLabel = computed(() => {
  const list = props.selected?.sources;
  if (!list?.length) return '—';
  return list.join(', ');
});

const magnitudeLabel = computed(() => {
  const v = props.selected?.magnitudeValue;
  const unit = props.selected?.magnitudeUnit;
  if (v == null) return '—';
  return unit ? `${v} ${unit}` : String(v);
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
.snow-popup {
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
  background: #e8e8e8;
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
  grid-template-columns: minmax(64px, 5.5em) 1fr;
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
