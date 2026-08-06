<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="vessel-popup"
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
          <span class="k">{{ t('vessel.mmsi') }}</span>
          <span class="v gotham-mono">{{ dash(selected.mmsi) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.imo') }}</span>
          <span class="v gotham-mono">{{ dash(selected.imo) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.callSign') }}</span>
          <span class="v gotham-mono">{{ dash(selected.callSign) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.status') }}</span>
          <span class="v">{{ statusText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.sog') }}</span>
          <span class="v gotham-mono">{{ sogText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.cog') }}</span>
          <span class="v gotham-mono">{{ formatCog(selected.cog) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.heading') }}</span>
          <span class="v gotham-mono">{{ formatHeading(selected.heading) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.destination') }}</span>
          <span class="v">{{ dash(selected.destination) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.draught') }}</span>
          <span class="v gotham-mono">{{ draughtText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.updated') }}</span>
          <span class="v">{{ timeText }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('vessel.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lng.toFixed(4) }}
          </span>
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
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import type { LiveVesselFeature } from '@/types/liveVessel';
import { dash, formatCog, formatHeading } from '@/types/liveVessel';
import { isViewerAlive } from '@/utils/cesium';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: LiveVesselFeature | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'open-object'): void;
}>();

const { t, locale } = useI18n();
const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

const title = computed(() => {
  void locale.value;
  const name = props.selected?.name?.trim();
  if (name) return name;
  return `${t('vessel.mmsi')} ${props.selected?.mmsi || '—'}`;
});

const statusText = computed(() => {
  void locale.value;
  const code = props.selected?.navStatus;
  if (code == null || !Number.isFinite(code)) return '—';
  const hit = t(`vessel.nav.${code}`, '\u0000');
  if (hit && hit !== '\u0000') return hit;
  return t('vessel.navUnknown').replace('{code}', String(code));
});

const sogText = computed(() => {
  void locale.value;
  const sog = props.selected?.sog;
  if (sog == null || !Number.isFinite(sog)) return '—';
  return `${sog.toFixed(1)} ${t('vessel.unitKn')}`;
});

const draughtText = computed(() => {
  void locale.value;
  const v = props.selected?.draught;
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v.toFixed(1)} ${t('vessel.unitM')}`;
});

const timeText = computed(() => {
  void locale.value;
  const iso = props.selected?.updatedAt;
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const core = d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, '');
  return `${core} ${t('vessel.utc')}`;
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
  (v) => {
    if (!v) {
      cartesian = null;
      anchor.value = null;
      return;
    }
    cartesian = C.Cartesian3.fromDegrees(v.lng, v.lat, 80);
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
.vessel-popup {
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
  background: #38bdf8;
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

.popup-foot {
  padding: 0.55rem 0.85rem 0.7rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.obj-btn {
  width: 100%;
  padding: 0.4rem 0;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: rgba(56, 189, 248, 0.08);
  color: #7dd3fc;
  font-size: 11px;
  letter-spacing: 0.08em;
  cursor: pointer;
}

.obj-btn:hover {
  background: rgba(56, 189, 248, 0.16);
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
