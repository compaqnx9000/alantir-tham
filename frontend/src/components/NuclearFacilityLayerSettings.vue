<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.nuclear') }}</span>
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
            @click="overlays.patchNuclearSettings({ color: c })"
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

      <!-- Country -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="countryOpen = !countryOpen">
          <span class="k">{{ t('nuclear.country') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ countryCountLabel }}</span>
            <button
              v-if="settings.countries.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearNuclearCountries()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: countryOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="countryOpen" class="multi-panel">
          <input
            v-model="countryQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list">
            <li v-for="c in filteredCountries" :key="c">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.countries.includes(c) }"
                @click="overlays.toggleNuclearCountry(c)"
              >
                <i class="box" :class="{ checked: settings.countries.includes(c) }" />
                <span class="gotham-mono">{{ c }}</span>
              </button>
            </li>
            <li v-if="!filteredCountries.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Status -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="statusOpen = !statusOpen">
          <span class="k">{{ t('nuclear.status') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ statusCountLabel }}</span>
            <button
              v-if="settings.statuses.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearNuclearStatuses()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: statusOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="statusOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="s in facets.statuses" :key="s">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.statuses.includes(s) }"
                @click="overlays.toggleNuclearStatus(s)"
              >
                <i class="box" :class="{ checked: settings.statuses.includes(s) }" />
                <span>{{ s }}</span>
              </button>
            </li>
            <li v-if="!facets.statuses.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Reactors -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="reactorOpen = !reactorOpen">
          <span class="k">{{ t('nuclear.reactors') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ reactorCountLabel }}</span>
            <button
              v-if="settings.reactors.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearNuclearReactors()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: reactorOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="reactorOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="n in facets.reactors" :key="n">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.reactors.includes(n) }"
                @click="overlays.toggleNuclearReactor(n)"
              >
                <i class="box" :class="{ checked: settings.reactors.includes(n) }" />
                <span class="gotham-mono">{{ n }}</span>
              </button>
            </li>
            <li v-if="!facets.reactors.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { BASE_COLOR_SWATCHES, useOverlaysStore } from '@/stores/overlays';
import { useI18n } from '@/composables/useI18n';

const { t, locale } = useI18n();
const overlays = useOverlaysStore();
const swatches = BASE_COLOR_SWATCHES;

const settings = computed(() => overlays.nuclearSettings);
const facets = computed(() => overlays.nuclearFacets);
const sliderPct = computed(() => {
  const min = 3;
  const max = 18;
  const v = settings.value.pixelSize;
  return `${((v - min) / (max - min)) * 100}%`;
});

const countryOpen = ref(true);
const countryQuery = ref('');
const statusOpen = ref(false);
const reactorOpen = ref(false);

function countLabel(selected: number, total: number) {
  void locale.value;
  if (!selected) return t('overlays.filterAll');
  return `${selected}/${total || '—'}`;
}

const countryCountLabel = computed(() =>
  countLabel(settings.value.countries.length, facets.value.countries.length)
);
const statusCountLabel = computed(() =>
  countLabel(settings.value.statuses.length, facets.value.statuses.length)
);
const reactorCountLabel = computed(() =>
  countLabel(settings.value.reactors.length, facets.value.reactors.length)
);

const filteredCountries = computed(() => {
  const q = countryQuery.value.trim().toLowerCase();
  const list = facets.value.countries;
  if (!q) return list;
  return list.filter((c) => c.toLowerCase().includes(q));
});

function onSize(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchNuclearSettings({ pixelSize: Math.max(3, Math.min(18, Math.round(n))) });
}

function reset() {
  overlays.resetNuclearSettings();
}
</script>

<style scoped>
.layer-settings {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  max-height: min(52vh, 460px);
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
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-top: 0.15rem;
}

.multi-search {
  width: 100%;
  box-sizing: border-box;
  background: #0a0c10 !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  border-radius: 2px !important;
  color: #e8e2d2;
  font-size: 11px;
  padding: 0.28rem 0.4rem;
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
