<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.shipping') }}</span>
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
        <div class="row-between">
          <span class="k">{{ t('overlays.color') }}</span>
          <button
            type="button"
            class="mode"
            :class="{ on: settings.colorByType }"
            @click="overlays.patchShippingSettings({ colorByType: true })"
          >
            {{ t('shipping.colorByType') }}
          </button>
        </div>
        <div class="swatches">
          <button
            v-for="c in swatches"
            :key="c"
            type="button"
            class="swatch"
            :class="{ active: !settings.colorByType && isSwatchActive(c) }"
            :style="{ background: c }"
            :title="c"
            @click="overlays.patchShippingSettings({ color: c, colorByType: false })"
          />
          <label
            class="swatch custom"
            :class="{ active: !settings.colorByType && isCustomColor }"
            :title="t('overlays.customColor')"
          >
            <span class="plus" aria-hidden="true">+</span>
            <input
              type="color"
              class="color-input"
              :value="normalizeHex(settings.color)"
              @input="onCustomColor(($event.target as HTMLInputElement).value)"
            />
          </label>
        </div>
      </div>

      <div class="field">
        <div class="row-between">
          <span class="k">{{ t('overlays.opacity') }}</span>
          <span class="v gotham-mono">{{ settings.opacity }}%</span>
        </div>
        <input
          class="slider"
          type="range"
          min="10"
          max="100"
          step="1"
          :value="settings.opacity"
          :style="{ '--slider-pct': sliderPct, '--slider-color': sliderColor }"
          @input="onOpacity(($event.target as HTMLInputElement).value)"
        />
      </div>

      <div class="sec-label legend-sec">{{ t('shipping.legend') }}</div>
      <ul class="legend">
        <li v-for="it in legendItems" :key="it.id">
          <i class="dot" :style="{ background: it.color }" />
          <span>{{ it.label }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { BASE_COLOR_SWATCHES, useOverlaysStore } from '@/stores/overlays';
import { useI18n } from '@/composables/useI18n';

const { t } = useI18n();
const overlays = useOverlaysStore();
const swatches = BASE_COLOR_SWATCHES;

const TYPE_COLORS = {
  Major: '#f2c94c',
  Middle: '#f2994a',
  Minor: '#eb5757',
} as const;

const settings = computed(() => overlays.shippingSettings);
const sliderPct = computed(() => {
  const min = 10;
  const max = 100;
  const v = settings.value.opacity;
  return `${((v - min) / (max - min)) * 100}%`;
});
const sliderColor = computed(() =>
  settings.value.colorByType ? TYPE_COLORS.Major : settings.value.color
);

const legendItems = computed(() => [
  { id: 'Major', label: 'Major', color: TYPE_COLORS.Major },
  { id: 'Middle', label: 'Middle', color: TYPE_COLORS.Middle },
  { id: 'Minor', label: 'Minor', color: TYPE_COLORS.Minor },
]);

function normalizeHex(c: string) {
  const s = (c || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    const r = s[1];
    const g = s[2];
    const b = s[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return '#f2c94c';
}

function isSwatchActive(c: string) {
  return normalizeHex(settings.value.color) === normalizeHex(c);
}

const isCustomColor = computed(() => {
  const cur = normalizeHex(settings.value.color);
  return !swatches.some((c) => normalizeHex(c) === cur);
});

function onCustomColor(raw: string) {
  overlays.patchShippingSettings({ color: normalizeHex(raw), colorByType: false });
}

function onOpacity(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchShippingSettings({ opacity: Math.max(10, Math.min(100, Math.round(n))) });
}

function reset() {
  overlays.resetShippingSettings();
}
</script>

<style scoped>
.layer-settings {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  max-height: min(36vh, 300px);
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

.legend-sec {
  margin-top: 0.2rem;
  padding-top: 0.4rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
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

.mode {
  border: none;
  background: transparent;
  color: #6a707a;
  font-size: 9px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
  padding: 0;
}

.mode.on,
.mode:hover {
  color: #00ff9d;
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
  position: relative;
}

.swatch.active {
  outline: 1px solid #fff;
  outline-offset: 1px;
}

.swatch.custom {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: conic-gradient(
    #e85d5d,
    #f1c40f,
    #2ecc71,
    #3498db,
    #9b59b6,
    #e91e63,
    #e85d5d
  );
  overflow: hidden;
}

.swatch.custom .plus {
  position: relative;
  z-index: 1;
  color: #0a0c10;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
  text-shadow: 0 0 2px rgba(255, 255, 255, 0.7);
}

.color-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  border: none;
  padding: 0;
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
  accent-color: var(--slider-color, #f2c94c);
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
    var(--slider-color, #f2c94c) 0%,
    var(--slider-color, #f2c94c) var(--slider-pct, 90%),
    rgba(255, 255, 255, 0.14) var(--slider-pct, 90%),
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
  background: #e8e4dc;
  border: none;
  box-shadow: none;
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
  background: var(--slider-color, #f2c94c);
}

.slider::-moz-range-thumb {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #e8e4dc;
  border: none;
}

.legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.legend li {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 11px;
  color: #c8c4b8;
}

.legend .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.15);
}
</style>
