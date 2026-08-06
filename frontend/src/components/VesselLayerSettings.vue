<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.vessels') }}</span>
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
            class="mode-btn"
            :class="{ on: settings.colorBySpeed }"
            @click="overlays.patchVesselSettings({ colorBySpeed: true })"
          >
            {{ t('vessel.colorBySpeed') }}
          </button>
        </div>
        <div class="swatches">
          <button
            v-for="c in swatches"
            :key="c"
            type="button"
            class="swatch"
            :class="{
              active: !settings.colorBySpeed && settings.color.toLowerCase() === c.toLowerCase(),
            }"
            :style="{ background: c }"
            :title="c"
            @click="overlays.patchVesselSettings({ color: c, colorBySpeed: false })"
          />
        </div>
      </div>

      <div class="field">
        <div class="row-between">
          <span class="k">{{ t('vessel.symbolSize') }}</span>
          <span class="v gotham-mono">{{ settings.symbolSize }}px</span>
        </div>
        <input
          class="slider"
          type="range"
          min="12"
          max="40"
          step="1"
          :value="settings.symbolSize"
          :style="{ '--slider-pct': sliderPct, '--slider-color': sliderColor }"
          @input="onSize(($event.target as HTMLInputElement).value)"
        />
      </div>

      <div v-if="settings.colorBySpeed" class="sec-label legend-sec">{{ t('vessel.legendSpeed') }}</div>
      <ul v-if="settings.colorBySpeed" class="legend">
        <li v-for="it in speedLegend" :key="it.id">
          <i class="dot" :style="{ background: it.color }" />
          <span>{{ it.label }}</span>
        </li>
      </ul>

      <div class="sec-label">{{ t('overlays.filters') }}</div>

      <!-- Motion -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="phaseOpen = !phaseOpen">
          <span class="k">{{ t('vessel.filterPhase') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ phaseCountLabel }}</span>
            <button
              v-if="settings.phases.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearVesselPhases()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: phaseOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="phaseOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in phaseItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.phases.includes(it.id) }"
                @click="overlays.toggleVesselPhase(it.id)"
              >
                <i class="box" :class="{ checked: settings.phases.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Speed -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="speedOpen = !speedOpen">
          <span class="k">{{ t('vessel.filterSpeed') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ speedCountLabel }}</span>
            <button
              v-if="settings.speeds.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearVesselSpeeds()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: speedOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="speedOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in speedItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.speeds.includes(it.id) }"
                @click="overlays.toggleVesselSpeed(it.id)"
              >
                <i class="box" :class="{ checked: settings.speeds.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Ship type -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="typeOpen = !typeOpen">
          <span class="k">{{ t('vessel.filterType') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ typeCountLabel }}</span>
            <button
              v-if="settings.types.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearVesselTypes()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: typeOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="typeOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in typeItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.types.includes(it.id) }"
                @click="overlays.toggleVesselType(it.id)"
              >
                <i class="box" :class="{ checked: settings.types.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Destination -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="destOpen = !destOpen">
          <span class="k">{{ t('vessel.filterDestination') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ destCountLabel }}</span>
            <button
              v-if="settings.destinations.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearVesselDestinations()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: destOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="destOpen" class="multi-panel">
          <input
            v-model="destQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list multi-list-scroll">
            <li v-for="d in visibleDestinations" :key="d">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.destinations.includes(d) }"
                @click="overlays.toggleVesselDestination(d)"
              >
                <i class="box" :class="{ checked: settings.destinations.includes(d) }" />
                <span class="gotham-mono">{{ d }}</span>
              </button>
            </li>
            <li v-if="!visibleDestinations.length" class="empty">
              {{ destQuery.trim() ? t('overlays.filterNoMatch') : t('vessel.filterDestHint') }}
            </li>
          </ul>
        </div>
      </div>

      <div class="source-divider" role="separator" />

      <div class="source-foot">
        <div class="sec-label">{{ t('vessel.sourceSec') }}</div>
        <p class="hint">{{ t('vessel.sourceHint') }}</p>
        <a
          :href="AISSTREAM_NETWORK_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="source-link"
        >
          {{ t('vessel.viewSource') }}
        </a>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  BASE_COLOR_SWATCHES,
  VESSEL_PHASE_KEYS,
  VESSEL_SPEED_COLORS,
  VESSEL_SPEED_KEYS,
  VESSEL_TYPE_KEYS,
  useOverlaysStore,
} from '@/stores/overlays';
import { AISSTREAM_NETWORK_URL } from '@/utils/aisStream';
import { useI18n } from '@/composables/useI18n';

const FACET_LIMIT = 80;

const { t, locale } = useI18n();
const overlays = useOverlaysStore();
const swatches = BASE_COLOR_SWATCHES;

const settings = computed(() => overlays.vesselSettings);
const facets = computed(() => overlays.vesselFacets);

const phaseOpen = ref(true);
const speedOpen = ref(false);
const typeOpen = ref(false);
const destOpen = ref(false);
const destQuery = ref('');

const sliderPct = computed(() => {
  const min = 12;
  const max = 40;
  const v = settings.value.symbolSize;
  return `${((v - min) / (max - min)) * 100}%`;
});

const sliderColor = computed(() =>
  settings.value.colorBySpeed
    ? VESSEL_SPEED_COLORS.medium
    : settings.value.color
);

const speedLegend = computed(() => {
  void locale.value;
  return VESSEL_SPEED_KEYS.map((id) => ({
    id,
    color: VESSEL_SPEED_COLORS[id],
    label: t(`vessel.speed.${id}`),
  }));
});

function countLabel(selected: number, total: number) {
  void locale.value;
  if (!selected) return t('overlays.filterAll');
  return `${selected}/${total || '—'}`;
}

function pickFacet(list: string[], query: string, selected: string[]) {
  const q = query.trim().toLowerCase();
  const selectedSet = new Set(selected);
  const matched = q ? list.filter((x) => x.toLowerCase().includes(q)) : list;
  const head = [
    ...selected.filter((x) => matched.includes(x) || selectedSet.has(x)),
    ...matched.filter((x) => !selectedSet.has(x)),
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of head) {
    if (seen.has(x)) continue;
    seen.add(x);
    out.push(x);
    if (out.length >= FACET_LIMIT) break;
  }
  return out;
}

const phaseCountLabel = computed(() =>
  countLabel(settings.value.phases.length, VESSEL_PHASE_KEYS.length)
);
const speedCountLabel = computed(() =>
  countLabel(settings.value.speeds.length, VESSEL_SPEED_KEYS.length)
);
const typeCountLabel = computed(() =>
  countLabel(settings.value.types.length, VESSEL_TYPE_KEYS.length)
);
const destCountLabel = computed(() =>
  countLabel(settings.value.destinations.length, facets.value.destinations.length)
);

const phaseItems = computed(() => {
  void locale.value;
  return VESSEL_PHASE_KEYS.map((id) => ({
    id,
    label: t(`vessel.phase.${id}`),
  }));
});

const speedItems = computed(() => {
  void locale.value;
  return VESSEL_SPEED_KEYS.map((id) => ({
    id,
    label: t(`vessel.speed.${id}`),
  }));
});

const typeItems = computed(() => {
  void locale.value;
  return VESSEL_TYPE_KEYS.map((id) => ({
    id,
    label: t(`vessel.type.${id}`),
  }));
});

const visibleDestinations = computed(() =>
  pickFacet(facets.value.destinations, destQuery.value, settings.value.destinations)
);

function onSize(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchVesselSettings({
    symbolSize: Math.max(12, Math.min(40, Math.round(n))),
  });
}

function reset() {
  overlays.resetVesselSettings();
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
  background: #00e68a;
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

.mode-btn {
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 3px;
  background: transparent;
  color: #8b8790;
  font-size: 9px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
  padding: 0.2rem 0.4rem;
}

.mode-btn.on {
  border-color: rgba(0, 230, 138, 0.55);
  color: #6ee7b7;
  background: rgba(0, 230, 138, 0.1);
}

.mode-btn:hover {
  color: #e8e8e8;
}

.v {
  font-size: 11px;
  color: #c8c4b8;
}

.swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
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
  outline: 1px solid #e8e8e8;
  outline-offset: 1px;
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
    var(--slider-color, #00e68a) 0%,
    var(--slider-color, #00e68a) var(--slider-pct, 50%),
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
  max-height: 9.5rem;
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

.source-divider {
  margin: 0.35rem 0 0.15rem;
  border: none;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.source-foot {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding-top: 0.15rem;
}

.source-foot .hint {
  margin: 0;
  font-size: 11px;
  line-height: 1.35;
  color: #8a9099;
  text-transform: none;
  letter-spacing: 0;
}

.source-link {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: #8ab4ff;
  text-decoration: none;
}

.source-link:hover {
  color: #b0ccff;
  text-decoration: underline;
}
</style>
