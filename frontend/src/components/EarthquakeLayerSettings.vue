<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.quakes') }}</span>
      </div>
      <div class="ls-actions">
        <button type="button" class="ghost" @click="reset">{{ t('overlays.reset') }}</button>
        <button type="button" class="close" :title="t('overlays.close')" @click="overlays.closeSettings()">
          ✕
        </button>
      </div>
    </header>

    <div class="ls-body">
      <div class="sec-label">{{ t('overlays.appearance') }}</div>

      <div class="field">
        <span class="k">{{ t('overlays.color') }}</span>
        <div class="swatches">
          <button
            v-for="c in swatches"
            :key="c"
            type="button"
            class="swatch"
            :class="{ active: settings.color.toLowerCase() === c.toLowerCase() }"
            :style="{ background: c }"
            :title="c"
            @click="overlays.patchQuakesSettings({ color: c })"
          />
        </div>
      </div>

      <div class="field">
        <div class="row-between">
          <span class="k">{{ t('overlays.dotSize') }}</span>
          <span class="v gotham-mono">{{ settings.pixelSize }}px</span>
        </div>
        <input
          class="slider"
          type="range"
          min="3"
          max="18"
          step="1"
          :value="settings.pixelSize"
          :style="{ '--slider-pct': sliderPct }"
          @input="onSize(($event.target as HTMLInputElement).value)"
        />
      </div>

      <div class="sec-label">{{ t('overlays.filters') }}</div>

      <!-- Magnitude -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="magOpen = !magOpen">
          <span class="k">{{ t('quake.filterMag') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ magCountLabel }}</span>
            <button
              v-if="settings.magnitudes.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearQuakeFilter('magnitudes')"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: magOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="magOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in magItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.magnitudes.includes(it.id) }"
                @click="overlays.toggleQuakeFilter('magnitudes', it.id)"
              >
                <i class="box" :class="{ checked: settings.magnitudes.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Depth -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="depthOpen = !depthOpen">
          <span class="k">{{ t('quake.filterDepth') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ depthCountLabel }}</span>
            <button
              v-if="settings.depths.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearQuakeFilter('depths')"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: depthOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="depthOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in depthItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.depths.includes(it.id) }"
                @click="overlays.toggleQuakeFilter('depths', it.id)"
              >
                <i class="box" :class="{ checked: settings.depths.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Alert -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="alertOpen = !alertOpen">
          <span class="k">{{ t('quake.filterAlert') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ alertCountLabel }}</span>
            <button
              v-if="settings.alerts.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearQuakeFilter('alerts')"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: alertOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="alertOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in alertItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.alerts.includes(it.id) }"
                @click="overlays.toggleQuakeFilter('alerts', it.id)"
              >
                <i class="box" :class="{ checked: settings.alerts.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  BASE_COLOR_SWATCHES,
  QUAKE_ALERT_KEYS,
  QUAKE_DEPTH_KEYS,
  QUAKE_MAG_KEYS,
  useOverlaysStore,
} from '@/stores/overlays';
import { useI18n } from '@/composables/useI18n';

const { t, locale } = useI18n();
const overlays = useOverlaysStore();
const swatches = BASE_COLOR_SWATCHES;

const settings = computed(() => overlays.quakesSettings);
const sliderPct = computed(() => {
  const min = 3;
  const max = 18;
  const v = settings.value.pixelSize;
  return `${((v - min) / (max - min)) * 100}%`;
});

const magOpen = ref(true);
const depthOpen = ref(false);
const alertOpen = ref(false);

const magItems = computed(() => {
  void locale.value;
  return QUAKE_MAG_KEYS.map((id) => ({ id, label: t(`quake.mag.${id}`) }));
});
const depthItems = computed(() => {
  void locale.value;
  return QUAKE_DEPTH_KEYS.map((id) => ({ id, label: t(`quake.depth.${id}`) }));
});
const alertItems = computed(() => {
  void locale.value;
  return QUAKE_ALERT_KEYS.map((id) => ({ id, label: t(`quake.alertFilter.${id}`) }));
});

function countLabel(selected: string[], total: number) {
  void locale.value;
  if (!selected.length) return t('overlays.filterAll');
  return `${selected.length}/${total || '—'}`;
}

const magCountLabel = computed(() => countLabel(settings.value.magnitudes, QUAKE_MAG_KEYS.length));
const depthCountLabel = computed(() => countLabel(settings.value.depths, QUAKE_DEPTH_KEYS.length));
const alertCountLabel = computed(() => countLabel(settings.value.alerts, QUAKE_ALERT_KEYS.length));

function onSize(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchQuakesSettings({ pixelSize: Math.max(3, Math.min(18, Math.round(n))) });
}

function reset() {
  overlays.resetQuakesSettings();
}
</script>

<style scoped>
.layer-settings {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  max-height: min(42vh, 360px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: #0c0e12;
  overflow: hidden;
}

.ls-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.45rem 0.55rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  background: #0a0c10;
}

.ls-title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #e8e8e8;
}

.accent {
  width: 3px;
  height: 12px;
  background: #e85d5d;
  border-radius: 1px;
  flex-shrink: 0;
}

.ls-layer {
  font-size: 9px;
  color: #6a707a;
  letter-spacing: 0.04em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ls-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}

.ghost {
  border: none;
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
  padding: 0.15rem 0.25rem;
}

.ghost:hover {
  color: #e8e8e8;
}

.close {
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none !important;
  background: transparent !important;
  color: #7a8088;
  cursor: pointer;
  padding: 0 !important;
  margin: 0;
  line-height: 1;
  font-size: 14px;
  font-weight: 400;
}

.close:hover {
  color: #e8e8e8;
}

.ls-body {
  overflow: auto;
  padding: 0.55rem 0.65rem 0.7rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.sec-label {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #67e8f9;
  text-transform: uppercase;
  margin-top: 0.15rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.k {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: #6a707a;
  text-transform: uppercase;
}

.row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.v {
  font-size: 11px;
  color: #c8c4b8;
}

.swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 0.28rem;
  align-items: center;
}

.swatch {
  width: 13px;
  height: 13px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 2px;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
}

.swatch.active {
  outline: 1px solid #fff;
  outline-offset: 1px;
}

.slider {
  width: 100%;
  height: 14px;
  margin: 0;
  padding: 0;
  appearance: none;
  -webkit-appearance: none;
  background: transparent !important;
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  outline: none !important;
  cursor: pointer;
  accent-color: #c45c4a;
}

.slider:focus,
.slider:focus-visible {
  outline: none !important;
  border: none !important;
  box-shadow: none !important;
}

.slider::-webkit-slider-runnable-track {
  height: 2px;
  border-radius: 1px;
  background: linear-gradient(
    to right,
    #c45c4a 0%,
    #c45c4a var(--slider-pct, 30%),
    rgba(255, 255, 255, 0.14) var(--slider-pct, 30%),
    rgba(255, 255, 255, 0.14) 100%
  );
}

.slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 10px;
  height: 10px;
  margin-top: -4px;
  border-radius: 50%;
  background: #f0f0f0;
  border: 1px solid rgba(0, 0, 0, 0.35);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.15);
  cursor: pointer;
}

.slider::-moz-range-track {
  height: 2px;
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.14);
  border: none;
}

.slider::-moz-range-progress {
  height: 2px;
  border-radius: 1px;
  background: #c45c4a;
}

.slider::-moz-range-thumb {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #f0f0f0;
  border: 1px solid rgba(0, 0, 0, 0.35);
  cursor: pointer;
}

.multi-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
  color: inherit;
  text-align: left;
}

.multi-meta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
}

.multi-meta .count {
  font-size: 10px;
  color: #00ff9d;
}

.clr {
  border: none;
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  padding: 0;
}

.clr:hover {
  color: #e8e8e8;
}

.caret {
  font-size: 8px;
  color: #6a707a;
  transition: transform 0.15s ease;
}

.caret.open {
  transform: rotate(180deg);
}

.multi-panel {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-top: 0.15rem;
}

.multi-list {
  list-style: none;
  margin: 0;
  padding: 0.15rem 0;
  max-height: 140px;
  overflow: auto;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  background: #0a0c10;
}

.multi-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  border: none;
  background: transparent;
  color: #e8e2d2;
  font-size: 11px;
  padding: 0.28rem 0.45rem;
  cursor: pointer;
  text-align: left;
}

.multi-item:hover {
  background: rgba(0, 255, 157, 0.06);
}

.multi-item .box {
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 2px;
  flex-shrink: 0;
  display: inline-block;
}

.multi-item .box.checked {
  border-color: rgba(0, 255, 157, 0.75);
  background: rgba(0, 255, 157, 0.2);
  box-shadow: inset 0 0 0 2px rgba(0, 255, 157, 0.85);
}
</style>
