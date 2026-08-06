<template>
  <div
    v-if="selected && anchor" v-draggable-panel
    class="sat-popup"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
  >
    <div class="popup-card">
      <header class="popup-head">
        <i class="accent" />
        <strong class="title gotham-mono">{{ selected.name || t('sat.fallback') }}</strong>
        <label class="orbit-toggle" :title="t('sat.orbitToggle')">
          <input
            type="checkbox"
            :checked="orbitOn"
            @change="onOrbitChange(($event.target as HTMLInputElement).checked)"
          />
          <span>{{ t('sat.orbit') }}</span>
        </label>
        <button type="button" class="close" :title="t('popup.close')" @click="emit('close')">✕</button>
      </header>
      <div class="popup-body">
        <div class="row">
          <span class="k">{{ t('sat.norad') }}</span>
          <span class="v gotham-mono">{{ dash(selected.noradId) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('sat.owner') }}</span>
          <span class="v gotham-mono">{{ ownerDisplay }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('sat.objectId') }}</span>
          <span class="v gotham-mono">{{ dash(selected.objectId) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('sat.epoch') }}</span>
          <span class="v">{{ dash(selected.epoch) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('sat.inclination') }}</span>
          <span class="v gotham-mono">{{ angleLabel(selected.inclination) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('sat.meanMotion') }}</span>
          <span class="v gotham-mono">{{ motionLabel(selected.meanMotion) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('sat.altitude') }}</span>
          <span class="v gotham-mono">{{ altLabel(selected.altKm) }}</span>
        </div>
        <div class="row">
          <span class="k">{{ t('sat.coords') }}</span>
          <span class="v gotham-mono">
            {{ selected.lat.toFixed(4) }}, {{ selected.lng.toFixed(4) }}
          </span>
        </div>

        <template v-if="orbitOn">
          <div class="section-label gotham-mono">{{ t('sat.orbitElements') }}</div>
          <div class="row">
            <span class="k">{{ t('sat.period') }}</span>
            <span class="v gotham-mono">{{ periodLabel(selected.periodMin) }}</span>
          </div>
          <div class="row">
            <span class="k">{{ t('sat.apogee') }}</span>
            <span class="v gotham-mono">{{ altLabel(selected.apogeeKm) }}</span>
          </div>
          <div class="row">
            <span class="k">{{ t('sat.perigee') }}</span>
            <span class="v gotham-mono">{{ altLabel(selected.perigeeKm) }}</span>
          </div>
          <div class="row">
            <span class="k">{{ t('sat.eccentricity') }}</span>
            <span class="v gotham-mono">{{ eccLabel(selected.eccentricity) }}</span>
          </div>
          <div class="row">
            <span class="k">{{ t('sat.raan') }}</span>
            <span class="v gotham-mono">{{ angleLabel(selected.raan) }}</span>
          </div>
          <div class="row">
            <span class="k">{{ t('sat.argPerigee') }}</span>
            <span class="v gotham-mono">{{ angleLabel(selected.argPerigee) }}</span>
          </div>
          <div class="row">
            <span class="k">{{ t('sat.meanAnomaly') }}</span>
            <span class="v gotham-mono">{{ angleLabel(selected.meanAnomaly) }}</span>
          </div>
        </template>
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
import type { CelestrakSatelliteFeature } from '@/types/celestrakSatellite';
import { dash } from '@/types/celestrakSatellite';
import { isViewerAlive } from '@/utils/cesium';
import { satcatOwnerLabel } from '@/utils/satcatOwners';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  viewer: any;
  selected: CelestrakSatelliteFeature | null;
  orbitOn?: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'toggle-orbit', on: boolean): void;
  (e: 'open-object'): void;
}>();

const { t, locale } = useI18n();

const ownerDisplay = computed(() => {
  const code = props.selected?.owner;
  if (!code) return '—';
  const label = satcatOwnerLabel(code, locale.value);
  return label === code ? code : `${label} (${code})`;
});

const C = Cesium as any;
const anchor = ref<{ x: number; y: number } | null>(null);
let removePostRender: (() => void) | null = null;
let cartesian: any = null;

function onOrbitChange(on: boolean) {
  emit('toggle-orbit', on);
}

function angleLabel(v: number | null) {
  return v == null ? '—' : `${v.toFixed(2)}°`;
}

function motionLabel(v: number | null) {
  return v == null ? '—' : `${v.toFixed(4)} rev/day`;
}

function altLabel(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v.toFixed(1)} km`;
}

function periodLabel(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return '—';
  if (v >= 120) {
    const h = Math.floor(v / 60);
    const m = v - h * 60;
    return `${h}h ${m.toFixed(1)}m`;
  }
  return `${v.toFixed(2)} min`;
}

function eccLabel(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return '—';
  return v.toFixed(7);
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
  (sat) => {
    if (!sat) {
      cartesian = null;
      anchor.value = null;
      return;
    }
    cartesian = C.Cartesian3.fromDegrees(sat.lng, sat.lat, sat.altKm * 1000);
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
.sat-popup {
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

.orbit-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  flex-shrink: 0;
  cursor: pointer;
  user-select: none;
  color: #8a9099;
  font-size: 10px;
  letter-spacing: 0.08em;
}

.orbit-toggle input {
  width: 13px;
  height: 13px;
  margin: 0;
  accent-color: #67e8f9;
  cursor: pointer;
}

.orbit-toggle:hover {
  color: #c8c8c8;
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

.section-label {
  margin-top: 0.35rem;
  padding-top: 0.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #67e8f9;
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
  padding: 0.45rem 0.65rem 0.55rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.obj-btn {
  width: 100%;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: rgba(14, 165, 233, 0.12);
  color: #7dd3fc;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.4rem 0.5rem;
  border-radius: 4px;
  cursor: pointer;
}

.obj-btn:hover {
  border-color: rgba(56, 189, 248, 0.6);
  color: #bae6fd;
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
