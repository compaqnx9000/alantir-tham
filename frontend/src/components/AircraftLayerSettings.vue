<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.aircraft') }}</span>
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
            :class="{ on: settings.colorByAltitude }"
            @click="overlays.patchAircraftSettings({ colorByAltitude: true })"
          >
            {{ t('aircraft.colorByAltitude') }}
          </button>
        </div>
        <div class="swatches">
          <button
            v-for="c in swatches"
            :key="c"
            type="button"
            class="swatch"
            :class="{
              active: !settings.colorByAltitude && settings.color.toLowerCase() === c.toLowerCase(),
            }"
            :style="{ background: c }"
            :title="c"
            @click="overlays.patchAircraftSettings({ color: c, colorByAltitude: false })"
          />
        </div>
      </div>

      <div class="field">
        <div class="row-between">
          <span class="k">{{ t('aircraft.symbolSize') }}</span>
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

      <div class="sec-label">{{ t('overlays.filters') }}</div>

      <!-- Phase -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="phaseOpen = !phaseOpen">
          <span class="k">{{ t('aircraft.filterPhase') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ phaseCountLabel }}</span>
            <button
              v-if="settings.phases.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearAircraftPhases()"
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
                @click="overlays.toggleAircraftPhase(it.id)"
              >
                <i class="box" :class="{ checked: settings.phases.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Altitude -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="altOpen = !altOpen">
          <span class="k">{{ t('aircraft.filterAltitude') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ altCountLabel }}</span>
            <button
              v-if="settings.altitudes.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearAircraftAltitudes()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: altOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="altOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in altItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.altitudes.includes(it.id) }"
                @click="overlays.toggleAircraftAltitude(it.id)"
              >
                <i class="box" :class="{ checked: settings.altitudes.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Country -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="countryOpen = !countryOpen">
          <span class="k">{{ t('aircraft.filterCountry') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ countryCountLabel }}</span>
            <button
              v-if="settings.countries.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearAircraftCountries()"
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
          <ul class="multi-list multi-list-scroll">
            <li v-for="c in visibleCountries" :key="c">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.countries.includes(c) }"
                @click="overlays.toggleAircraftCountry(c)"
              >
                <i class="box" :class="{ checked: settings.countries.includes(c) }" />
                <span class="gotham-mono">{{ c }}</span>
              </button>
            </li>
            <li v-if="!visibleCountries.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Callsign -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="csOpen = !csOpen">
          <span class="k">{{ t('aircraft.filterCallsign') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ csCountLabel }}</span>
            <button
              v-if="settings.callsigns.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearAircraftCallsigns()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: csOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="csOpen" class="multi-panel">
          <input
            v-model="csQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list multi-list-scroll">
            <li v-for="cs in visibleCallsigns" :key="cs">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.callsigns.includes(cs) }"
                @click="overlays.toggleAircraftCallsign(cs)"
              >
                <i class="box" :class="{ checked: settings.callsigns.includes(cs) }" />
                <span class="gotham-mono">{{ cs }}</span>
              </button>
            </li>
            <li v-if="!visibleCallsigns.length" class="empty">
              {{ csQuery.trim() ? t('overlays.filterNoMatch') : t('aircraft.filterSearchHint') }}
            </li>
          </ul>
        </div>
      </div>

      <div class="sec-label">{{ t('aircraft.globalSec') }}</div>
      <div class="field global-field">
        <p class="hint">{{ t('aircraft.globalHint') }}</p>
        <div class="global-actions">
          <button
            type="button"
            class="ghost primary"
            :disabled="overlays.aircraftGlobalBusy"
            @click="overlays.requestAircraftGlobalFetch()"
          >
            {{
              overlays.aircraftGlobalBusy
                ? t('aircraft.globalBusy')
                : t('aircraft.globalFetch')
            }}
          </button>
          <button
            v-if="overlays.aircraftGlobalHoldUntil > Date.now()"
            type="button"
            class="ghost"
            @click="onReleaseHold"
          >
            {{ t('aircraft.globalResume') }}
          </button>
        </div>
        <p v-if="globalStatusText" class="status gotham-mono">{{ globalStatusText }}</p>
      </div>

      <div class="sec-label legend-sec">{{ t('aircraft.legendAltitude') }}</div>
      <div class="alt-legend">
        <div class="alt-bar" :style="{ background: altGradient }" />
        <div class="alt-ticks">
          <span v-for="ft in altTicks" :key="ft" class="gotham-mono">{{ formatFt(ft) }}</span>
        </div>
      </div>

      <div class="source-divider" role="separator" />

      <div class="source-foot">
        <div class="sec-label">{{ t('aircraft.sourceSec') }}</div>
        <p class="hint">{{ t('aircraft.sourceHint') }}</p>
        <a
          :href="OPENSKY_NETWORK_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="source-link"
        >
          {{ t('aircraft.viewSource') }}
        </a>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  AIRCRAFT_ALTITUDE_KEYS,
  AIRCRAFT_PHASE_KEYS,
  BASE_COLOR_SWATCHES,
  useOverlaysStore,
} from '@/stores/overlays';
import {
  AIRCRAFT_ALT_LEGEND_FT,
  aircraftAltitudeLegendGradient,
  aircraftColorFromAltitudeFt,
} from '@/utils/aircraftAltitudeColor';
import { OPENSKY_NETWORK_URL } from '@/utils/openskyAircraft';
import { useI18n } from '@/composables/useI18n';

const FACET_LIMIT = 80;

const { t, locale } = useI18n();
const overlays = useOverlaysStore();
const swatches = BASE_COLOR_SWATCHES;

const settings = computed(() => overlays.aircraftSettings);
const facets = computed(() => overlays.aircraftFacets);
const globalStatusText = computed(() => {
  const raw = overlays.aircraftGlobalStatus;
  const hold = overlays.aircraftGlobalHoldUntil;
  if (overlays.aircraftGlobalBusy) {
    if (raw.startsWith('入库') || raw.includes('入库中')) return raw;
    return t('aircraft.globalBusy');
  }
  if (raw.includes('|')) {
    const [mapN, savedN] = raw.split('|');
    const mins =
      hold > Date.now() ? Math.max(1, Math.ceil((hold - Date.now()) / 60_000)) : 0;
    const base = t('aircraft.globalOkFull')
      .replace('{n}', mapN)
      .replace('{s}', savedN);
    if (mins > 0) return `${base} · ${t('aircraft.globalHoldMin').replace('{m}', String(mins))}`;
    return base;
  }
  if (raw && /^\d+$/.test(raw) && hold > Date.now()) {
    const mins = Math.max(1, Math.ceil((hold - Date.now()) / 60_000));
    return t('aircraft.globalOk')
      .replace('{n}', raw)
      .replace('{m}', String(mins));
  }
  if (raw) return raw;
  return '';
});

function onReleaseHold() {
  overlays.releaseAircraftGlobalHold();
}
const sliderPct = computed(() => {
  const min = 12;
  const max = 40;
  const v = settings.value.symbolSize;
  return `${((v - min) / (max - min)) * 100}%`;
});
const sliderColor = computed(() =>
  settings.value.colorByAltitude
    ? aircraftColorFromAltitudeFt(20000)
    : settings.value.color
);
const altGradient = aircraftAltitudeLegendGradient();
const altTicks = AIRCRAFT_ALT_LEGEND_FT;

function formatFt(ft: number) {
  if (ft >= 1000) return `${ft / 1000}k`;
  return String(ft);
}

const phaseOpen = ref(true);
const altOpen = ref(true);
const countryOpen = ref(true);
const csOpen = ref(false);
const countryQuery = ref('');
const csQuery = ref('');

function countLabel(selected: number, total: number) {
  void locale.value;
  if (!selected) return t('overlays.filterAll');
  return `${selected}/${total || '—'}`;
}

function pickFacet(
  list: string[],
  query: string,
  selected: string[],
  opts?: { requireQuery?: boolean }
) {
  const q = query.trim().toLowerCase();
  const selectedSet = new Set(selected);
  if (opts?.requireQuery && !q) return selected.slice(0, FACET_LIMIT);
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
  countLabel(settings.value.phases.length, AIRCRAFT_PHASE_KEYS.length)
);
const altCountLabel = computed(() =>
  countLabel(settings.value.altitudes.length, AIRCRAFT_ALTITUDE_KEYS.length)
);
const countryCountLabel = computed(() =>
  countLabel(settings.value.countries.length, facets.value.countries.length)
);
const csCountLabel = computed(() =>
  countLabel(settings.value.callsigns.length, facets.value.callsigns.length)
);

const phaseItems = computed(() => {
  void locale.value;
  return AIRCRAFT_PHASE_KEYS.map((id) => ({
    id,
    label: t(`aircraft.phase.${id}`),
  }));
});

const altItems = computed(() => {
  void locale.value;
  return AIRCRAFT_ALTITUDE_KEYS.map((id) => ({
    id,
    label: t(`aircraft.alt.${id}`),
  }));
});

const visibleCountries = computed(() =>
  pickFacet(facets.value.countries, countryQuery.value, settings.value.countries)
);
const visibleCallsigns = computed(() =>
  pickFacet(facets.value.callsigns, csQuery.value, settings.value.callsigns, {
    requireQuery: true,
  })
);

function onSize(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchAircraftSettings({
    symbolSize: Math.max(12, Math.min(40, Math.round(n))),
  });
}

function reset() {
  overlays.resetAircraftSettings();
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
  background: #e879f9;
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

.ghost:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ghost.primary {
  border: 1px solid rgba(56, 189, 248, 0.4);
  border-radius: 4px;
  color: #7dd3fc;
  padding: 0.3rem 0.5rem;
}

.ghost.primary:hover:not(:disabled) {
  border-color: rgba(56, 189, 248, 0.7);
  color: #bae6fd;
}

.global-field .hint {
  margin: 0 0 0.45rem;
  font-size: 11px;
  line-height: 1.35;
  color: #8a9099;
  text-transform: none;
  letter-spacing: 0;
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

.global-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
}

.global-field .status {
  margin: 0.4rem 0 0;
  font-size: 10px;
  color: #a3e635;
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

.alt-legend {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.alt-bar {
  height: 10px;
  border-radius: 2px;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.alt-ticks {
  display: flex;
  justify-content: space-between;
  gap: 0.15rem;
  font-size: 8px;
  color: #6a707a;
  letter-spacing: 0.02em;
}

.alt-ticks span {
  flex: 1;
  text-align: center;
  overflow: hidden;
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
  border-color: rgba(232, 121, 249, 0.55);
  color: #f0abfc;
  background: rgba(232, 121, 249, 0.1);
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
    var(--slider-color, #e879f9) 0%,
    var(--slider-color, #e879f9) var(--slider-pct, 50%),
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
  background: var(--slider-color, #e879f9);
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
