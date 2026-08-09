<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.bases') }}</span>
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
            @click="overlays.patchBasesSettings({ color: c })"
          />
        </div>
      </div>

      <div class="field">
        <div class="row-between">
          <span class="k">{{ t('overlays.symbolSize') }}</span>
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

      <div class="field">
        <span class="k">{{ t('base.symbolLegend') }}</span>
        <p class="legend-hint">{{ t('base.symbolLegendHint') }}</p>
        <ul class="symbol-legend">
          <li v-for="row in symbolLegend" :key="row.kind">
            <img :src="row.src" alt="" class="sym" :style="{ background: settings.color }" />
            <span>{{ t(row.labelKey) }}</span>
          </li>
        </ul>
      </div>

      <div class="sec-label">{{ t('overlays.filters') }}</div>

      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="countryOpen = !countryOpen">
          <span class="k">{{ t('base.country') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ countryCountLabel }}</span>
            <button
              v-if="settings.countries.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearBasesCountries()"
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
                @click="overlays.toggleBasesCountry(c)"
              >
                <i class="box" :class="{ checked: settings.countries.includes(c) }" />
                <span class="gotham-mono">{{ c }}</span>
              </button>
            </li>
            <li v-if="!filteredCountries.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="branchOpen = !branchOpen">
          <span class="k">{{ t('base.branch') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ branchCountLabel }}</span>
            <button
              v-if="settings.branches.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearBasesBranches()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: branchOpen }" aria-hidden="true">▼</span>
          </span>
        </button>

        <div v-show="branchOpen" class="multi-panel">
          <input
            v-model="branchQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list">
            <li v-for="b in filteredBranches" :key="b">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.branches.includes(b) }"
                @click="overlays.toggleBasesBranch(b)"
              >
                <i class="box" :class="{ checked: settings.branches.includes(b) }" />
                <span>{{ b }}</span>
              </button>
            </li>
            <li v-if="!filteredBranches.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="typeOpen = !typeOpen">
          <span class="k">{{ t('base.type') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ typeCountLabel }}</span>
            <button
              v-if="settings.facilityTypes.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearBasesFacilityTypes()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: typeOpen }" aria-hidden="true">▼</span>
          </span>
        </button>

        <div v-show="typeOpen" class="multi-panel">
          <input
            v-model="typeQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list">
            <li v-for="ty in filteredTypes" :key="ty">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.facilityTypes.includes(ty) }"
                @click="overlays.toggleBasesFacilityType(ty)"
              >
                <i class="box" :class="{ checked: settings.facilityTypes.includes(ty) }" />
                <span>{{ ty }}</span>
              </button>
            </li>
            <li v-if="!filteredTypes.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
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
import {
  getMilitaryBaseSymbolCanvas,
  type MilitaryBaseSymbolKind,
} from '@/utils/militaryBaseSymbol';

const { t, locale } = useI18n();
const overlays = useOverlaysStore();
const swatches = BASE_COLOR_SWATCHES;

const SYMBOL_ROWS: { kind: MilitaryBaseSymbolKind; labelKey: string }[] = [
  { kind: 'land', labelKey: 'base.symLand' },
  { kind: 'air', labelKey: 'base.symAir' },
  { kind: 'naval', labelKey: 'base.symNaval' },
  { kind: 'nuclear', labelKey: 'base.symNuclear' },
  { kind: 'sensor', labelKey: 'base.symSensor' },
  { kind: 'storage', labelKey: 'base.symStorage' },
];

const symbolLegend = computed(() =>
  SYMBOL_ROWS.map((row) => ({
    ...row,
    src: getMilitaryBaseSymbolCanvas(row.kind).toDataURL('image/png'),
  }))
);

const settings = computed(() => overlays.basesSettings);
const facets = computed(() => overlays.basesFacets);
const sliderPct = computed(() => {
  const min = 3;
  const max = 18;
  const v = settings.value.pixelSize;
  return `${((v - min) / (max - min)) * 100}%`;
});
const countryOpen = ref(true);
const countryQuery = ref('');
const branchOpen = ref(false);
const branchQuery = ref('');
const typeOpen = ref(false);
const typeQuery = ref('');

const countryCountLabel = computed(() => {
  void locale.value;
  const total = facets.value.countries.length;
  const n = settings.value.countries.length;
  if (!n) return t('overlays.filterAll');
  return `${n}/${total || '—'}`;
});

const branchCountLabel = computed(() => {
  void locale.value;
  const total = facets.value.branches.length;
  const n = settings.value.branches.length;
  if (!n) return t('overlays.filterAll');
  return `${n}/${total || '—'}`;
});

const typeCountLabel = computed(() => {
  void locale.value;
  const total = facets.value.types.length;
  const n = settings.value.facilityTypes.length;
  if (!n) return t('overlays.filterAll');
  return `${n}/${total || '—'}`;
});

const filteredCountries = computed(() => {
  const q = countryQuery.value.trim().toLowerCase();
  const list = facets.value.countries;
  if (!q) return list;
  return list.filter((c) => c.toLowerCase().includes(q));
});

const filteredBranches = computed(() => {
  const q = branchQuery.value.trim().toLowerCase();
  const list = facets.value.branches;
  if (!q) return list;
  return list.filter((b) => b.toLowerCase().includes(q));
});

const filteredTypes = computed(() => {
  const q = typeQuery.value.trim().toLowerCase();
  const list = facets.value.types;
  if (!q) return list;
  return list.filter((ty) => ty.toLowerCase().includes(q));
});

function onSize(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchBasesSettings({ pixelSize: Math.max(3, Math.min(18, Math.round(n))) });
}

function reset() {
  overlays.resetBasesSettings();
  countryQuery.value = '';
  branchQuery.value = '';
  typeQuery.value = '';
}
</script>

<style scoped>
.layer-settings {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  max-height: min(52vh, 440px);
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

.legend-hint {
  margin: 0;
  font-size: 10px;
  color: #6a707a;
  line-height: 1.35;
}

.symbol-legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.28rem 0.45rem;
}

.symbol-legend li {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 10px;
  color: #c8c4b8;
}

.symbol-legend .sym {
  width: 18px;
  height: 18px;
  object-fit: contain;
  border-radius: 2px;
  flex-shrink: 0;
  image-rendering: pixelated;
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

.field select,
.field input[type='search'] {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 2px;
  background: #12151a;
  color: #e8e2d2;
  font-size: 11px;
  padding: 0.35rem 0.45rem;
}

.field select:focus,
.field input[type='search']:focus {
  outline: none;
  border-color: rgba(0, 255, 157, 0.4);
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
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 2px;
  background: #12151a;
  color: #e8e2d2;
  font-size: 11px;
  padding: 0.35rem 0.45rem;
}

.multi-search:focus {
  outline: none;
  border-color: rgba(0, 255, 157, 0.4);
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

.multi-list .empty {
  padding: 0.45rem;
  font-size: 10px;
  color: #6a707a;
}
</style>
