<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.firms') }}</span>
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
            @click="overlays.patchFirmsSettings({ color: c })"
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

      <!-- Intensity -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="intensityOpen = !intensityOpen">
          <span class="k">{{ t('firms.filterIntensity') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ intensityCountLabel }}</span>
            <button
              v-if="settings.intensities.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearFirmsIntensities()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: intensityOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="intensityOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in intensityItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.intensities.includes(it.id) }"
                @click="overlays.toggleFirmsIntensity(it.id)"
              >
                <i class="box" :class="{ checked: settings.intensities.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Satellite -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="satOpen = !satOpen">
          <span class="k">{{ t('firms.filterSatellite') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ satCountLabel }}</span>
            <button
              v-if="settings.satellites.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearFirmsSatellites()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: satOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="satOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="s in facets.satellites" :key="s">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.satellites.includes(s) }"
                @click="overlays.toggleFirmsSatellite(s)"
              >
                <i class="box" :class="{ checked: settings.satellites.includes(s) }" />
                <span class="gotham-mono">{{ satLabel(s) }}</span>
              </button>
            </li>
            <li v-if="!facets.satellites.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Confidence -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="confOpen = !confOpen">
          <span class="k">{{ t('firms.filterConfidence') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ confCountLabel }}</span>
            <button
              v-if="settings.confidences.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearFirmsConfidences()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: confOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="confOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in confItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.confidences.includes(it.id) }"
                @click="overlays.toggleFirmsConfidence(it.id)"
              >
                <i class="box" :class="{ checked: settings.confidences.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Day/Night -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="dnOpen = !dnOpen">
          <span class="k">{{ t('firms.filterDayNight') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ dnCountLabel }}</span>
            <button
              v-if="settings.daynights.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearFirmsDayNights()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: dnOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="dnOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in dnItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.daynights.includes(it.id) }"
                @click="overlays.toggleFirmsDayNight(it.id)"
              >
                <i class="box" :class="{ checked: settings.daynights.includes(it.id) }" />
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
  FIRMS_CONFIDENCE_KEYS,
  FIRMS_DAYNIGHT_KEYS,
  FIRMS_INTENSITY_KEYS,
  useOverlaysStore,
} from '@/stores/overlays';
import { useI18n } from '@/composables/useI18n';

const { t, locale } = useI18n();
const overlays = useOverlaysStore();
const swatches = BASE_COLOR_SWATCHES;

const settings = computed(() => overlays.firmsSettings);
const facets = computed(() => overlays.firmsFacets);
const sliderPct = computed(() => {
  const min = 3;
  const max = 18;
  const v = settings.value.pixelSize;
  return `${((v - min) / (max - min)) * 100}%`;
});

const intensityOpen = ref(true);
const satOpen = ref(false);
const confOpen = ref(false);
const dnOpen = ref(false);

function countLabel(selected: number, total: number) {
  void locale.value;
  if (!selected) return t('overlays.filterAll');
  return `${selected}/${total || '—'}`;
}

const intensityItems = computed(() => {
  void locale.value;
  return FIRMS_INTENSITY_KEYS.map((id) => ({
    id,
    label: t(`firms.intensity.${id}`),
  }));
});
const confItems = computed(() => {
  void locale.value;
  return FIRMS_CONFIDENCE_KEYS.map((id) => ({
    id,
    label:
      id === 'h' ? t('fire.confHigh') : id === 'n' ? t('fire.confNominal') : t('fire.confLow'),
  }));
});
const dnItems = computed(() => {
  void locale.value;
  return FIRMS_DAYNIGHT_KEYS.map((id) => ({
    id,
    label: id === 'D' ? t('fire.day') : t('fire.night'),
  }));
});

const intensityCountLabel = computed(() =>
  countLabel(settings.value.intensities.length, FIRMS_INTENSITY_KEYS.length)
);
const satCountLabel = computed(() =>
  countLabel(settings.value.satellites.length, facets.value.satellites.length)
);
const confCountLabel = computed(() =>
  countLabel(settings.value.confidences.length, FIRMS_CONFIDENCE_KEYS.length)
);
const dnCountLabel = computed(() =>
  countLabel(settings.value.daynights.length, FIRMS_DAYNIGHT_KEYS.length)
);

function satLabel(code: string) {
  void locale.value;
  const c = (code || '').toUpperCase();
  if (c === 'N' || c === 'NPP') return t('fire.satNpp');
  if (c === '1' || c === 'NOAA20' || c === 'N20') return t('fire.satNoaa20');
  if (c === '2' || c === 'NOAA21' || c === 'N21') return t('fire.satNoaa21');
  return code;
}

function onSize(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchFirmsSettings({ pixelSize: Math.max(3, Math.min(18, Math.round(n))) });
}

function reset() {
  overlays.resetFirmsSettings();
}
</script>

<style scoped>
.layer-settings {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  max-height: min(52vh, 480px);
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
  background: #e8e4dc;
  border: none;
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
  background: #e8e4dc;
  border: none;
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
  margin-top: 0.15rem;
}

.multi-list {
  list-style: none;
  margin: 0;
  padding: 0.15rem 0;
  max-height: 120px;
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

.empty {
  font-size: 10px;
  color: #6a707a;
  padding: 0.4rem 0.45rem;
}
</style>
