<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.ham') }}</span>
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

      <!-- Band -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="bandOpen = !bandOpen">
          <span class="k">{{ t('ham.filterBand') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ bandCountLabel }}</span>
            <button
              v-if="settings.bands.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearHamBands()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: bandOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="bandOpen" class="multi-panel">
          <input
            v-model="bandQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list multi-list-scroll">
            <li v-for="b in filteredBands" :key="b">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.bands.includes(b) }"
                @click="overlays.toggleHamBand(b)"
              >
                <i class="box" :class="{ checked: settings.bands.includes(b) }" />
                <span class="gotham-mono">{{ b }}</span>
              </button>
            </li>
            <li v-if="!filteredBands.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Mode -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="modeOpen = !modeOpen">
          <span class="k">{{ t('ham.filterMode') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ modeCountLabel }}</span>
            <button
              v-if="settings.modes.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearHamModes()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: modeOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="modeOpen" class="multi-panel">
          <input
            v-model="modeQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list multi-list-scroll">
            <li v-for="m in filteredModes" :key="m">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.modes.includes(m) }"
                @click="overlays.toggleHamMode(m)"
              >
                <i class="box" :class="{ checked: settings.modes.includes(m) }" />
                <span class="gotham-mono">{{ m }}</span>
              </button>
            </li>
            <li v-if="!filteredModes.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Status -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="statusOpen = !statusOpen">
          <span class="k">{{ t('ham.filterStatus') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ statusCountLabel }}</span>
            <button
              v-if="settings.statuses.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearHamStatuses()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: statusOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="statusOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="s in statusItems" :key="s">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.statuses.includes(s) }"
                @click="overlays.toggleHamStatus(s)"
              >
                <i class="box" :class="{ checked: settings.statuses.includes(s) }" />
                <span>{{ s }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div class="sec-label legend-sec">{{ t('ham.legend') }}</div>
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
import { computed, ref } from 'vue';
import { useOverlaysStore } from '@/stores/overlays';
import {
  HAM_BAND_COLORS,
  HAM_LEGEND_BAND_KEYS,
  HAM_STATUS_KEYS,
} from '@/types/hamRepeater';
import { useI18n } from '@/composables/useI18n';

const { t, locale } = useI18n();
const overlays = useOverlaysStore();

const settings = computed(() => overlays.hamSettings);
const facets = computed(() => overlays.hamFacets);
const sliderPct = computed(() => {
  const min = 3;
  const max = 18;
  const v = settings.value.pixelSize;
  return `${((v - min) / (max - min)) * 100}%`;
});

const bandOpen = ref(true);
const modeOpen = ref(false);
const statusOpen = ref(false);
const bandQuery = ref('');
const modeQuery = ref('');

const statusItems = computed(() => {
  const fromData = facets.value.statuses;
  if (fromData.length) return fromData;
  return [...HAM_STATUS_KEYS];
});

const legendItems = computed(() => {
  void locale.value;
  return HAM_LEGEND_BAND_KEYS.map((id) => ({
    id,
    color: HAM_BAND_COLORS[id],
    label: t(`ham.legend.${id}`),
  }));
});

function countLabel(selected: number, total: number) {
  void locale.value;
  if (!selected) return t('overlays.filterAll');
  return `${selected}/${total || '—'}`;
}

const bandCountLabel = computed(() =>
  countLabel(settings.value.bands.length, facets.value.bands.length)
);
const modeCountLabel = computed(() =>
  countLabel(settings.value.modes.length, facets.value.modes.length)
);
const statusCountLabel = computed(() =>
  countLabel(settings.value.statuses.length, statusItems.value.length)
);

const filteredBands = computed(() => {
  const q = bandQuery.value.trim().toLowerCase();
  const list = facets.value.bands;
  if (!q) return list;
  return list.filter((b) => b.toLowerCase().includes(q));
});

const filteredModes = computed(() => {
  const q = modeQuery.value.trim().toLowerCase();
  const list = facets.value.modes;
  if (!q) return list;
  return list.filter((m) => m.toLowerCase().includes(q));
});

function onSize(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchHamSettings({ pixelSize: Math.max(3, Math.min(18, Math.round(n))) });
}

function reset() {
  overlays.resetHamSettings();
}
</script>

<style scoped>
.layer-settings {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  max-height: min(52vh, 520px);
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
  border-radius: 1px;
  background: #6bcf8e;
  flex-shrink: 0;
}

.ls-layer {
  margin-left: 0.15rem;
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.06);
  color: #9aa0a8;
  font-size: 9px;
  letter-spacing: 0.06em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 12rem;
}

.ls-actions {
  display: flex;
  align-items: center;
  gap: 0.25rem;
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
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  background: transparent;
  color: #a8a8a8;
  font-size: 11px;
  cursor: pointer;
}

.close:hover {
  color: #e8e8e8;
  border-color: rgba(255, 255, 255, 0.22);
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
  margin-top: 0.25rem;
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

.slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 16px;
  background: transparent;
  cursor: pointer;
}

.slider::-webkit-slider-runnable-track {
  height: 2px;
  border-radius: 1px;
  background: linear-gradient(
    to right,
    #6bcf8e 0%,
    #6bcf8e var(--slider-pct, 50%),
    rgba(255, 255, 255, 0.14) var(--slider-pct, 50%),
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
  background: #6bcf8e;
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
  padding: 0.35rem 0.55rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  background: #0a0c10;
  color: #d8d8d8;
  font-size: 10px;
  letter-spacing: 0.06em;
  outline: none;
}

.multi-search::placeholder {
  color: #5a6068;
  text-transform: uppercase;
}

.multi-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.multi-list-scroll {
  max-height: 8rem;
  overflow: auto;
}

.multi-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  border: none;
  background: transparent;
  padding: 0.28rem 0.2rem;
  cursor: pointer;
  color: #b8b4a8;
  font-size: 11px;
  text-align: left;
}

.multi-item:hover {
  background: rgba(255, 255, 255, 0.04);
  color: #e8e8e8;
}

.multi-item.on {
  color: #e8e8e8;
}

.box {
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 2px;
  flex-shrink: 0;
  background: transparent;
}

.box.checked {
  border-color: #00f5a0;
  background: #00f5a0;
  box-shadow: inset 0 0 0 2px #0c0e12;
}

.empty {
  font-size: 10px;
  color: #6a707a;
  padding: 0.4rem 0.45rem;
}

.legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.35rem 0.75rem;
}

.legend li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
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
