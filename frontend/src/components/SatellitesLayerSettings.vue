<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.sats') }}</span>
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
            @click="overlays.patchSatsSettings({ color: c })"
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
          :style="{ '--slider-pct': sliderPct, '--slider-color': settings.color }"
          @input="onSize(($event.target as HTMLInputElement).value)"
        />
      </div>

      <div class="sec-label">{{ t('overlays.filters') }}</div>

      <!-- Name -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="nameOpen = !nameOpen">
          <span class="k">{{ t('sats.filterName') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ nameCountLabel }}</span>
            <button
              v-if="settings.names.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearSatsNames()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: nameOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="nameOpen" class="multi-panel">
          <input
            v-model="nameQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list multi-list-scroll">
            <li v-for="n in visibleNames" :key="n">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.names.includes(n) }"
                @click="overlays.toggleSatsName(n)"
              >
                <i class="box" :class="{ checked: settings.names.includes(n) }" />
                <span class="gotham-mono">{{ n }}</span>
              </button>
            </li>
            <li v-if="!visibleNames.length" class="empty">
              {{ nameQuery.trim() ? t('overlays.filterNoMatch') : t('sats.filterSearchHint') }}
            </li>
          </ul>
        </div>
      </div>

      <!-- NORAD -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="noradOpen = !noradOpen">
          <span class="k">{{ t('sats.filterNorad') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ noradCountLabel }}</span>
            <button
              v-if="settings.norads.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearSatsNorads()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: noradOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="noradOpen" class="multi-panel">
          <input
            v-model="noradQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list multi-list-scroll">
            <li v-for="n in visibleNorads" :key="n">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.norads.includes(n) }"
                @click="overlays.toggleSatsNorad(n)"
              >
                <i class="box" :class="{ checked: settings.norads.includes(n) }" />
                <span class="gotham-mono">{{ n }}</span>
              </button>
            </li>
            <li v-if="!visibleNorads.length" class="empty">
              {{ noradQuery.trim() ? t('overlays.filterNoMatch') : t('sats.filterSearchHint') }}
            </li>
          </ul>
        </div>
      </div>

      <!-- Owner -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="ownerOpen = !ownerOpen">
          <span class="k">{{ t('sats.filterOwner') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ ownerCountLabel }}</span>
            <button
              v-if="settings.owners.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearSatsOwners()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: ownerOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="ownerOpen" class="multi-panel">
          <input
            v-model="ownerQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list multi-list-scroll">
            <li v-for="o in visibleOwners" :key="o">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.owners.includes(o) }"
                @click="overlays.toggleSatsOwner(o)"
              >
                <i class="box" :class="{ checked: settings.owners.includes(o) }" />
                <span class="gotham-mono">{{ ownerLabel(o) }}</span>
              </button>
            </li>
            <li v-if="!visibleOwners.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Object ID -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="objectOpen = !objectOpen">
          <span class="k">{{ t('sats.filterObjectId') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ objectCountLabel }}</span>
            <button
              v-if="settings.objectIds.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearSatsObjectIds()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: objectOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="objectOpen" class="multi-panel">
          <input
            v-model="objectQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list multi-list-scroll">
            <li v-for="id in visibleObjectIds" :key="id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.objectIds.includes(id) }"
                @click="overlays.toggleSatsObjectId(id)"
              >
                <i class="box" :class="{ checked: settings.objectIds.includes(id) }" />
                <span class="gotham-mono">{{ id }}</span>
              </button>
            </li>
            <li v-if="!visibleObjectIds.length" class="empty">
              {{ objectQuery.trim() ? t('overlays.filterNoMatch') : t('sats.filterSearchHint') }}
            </li>
          </ul>
        </div>
      </div>

      <!-- Altitude / orbit class -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="orbitOpen = !orbitOpen">
          <span class="k">{{ t('sats.filterAltitude') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ orbitCountLabel }}</span>
            <button
              v-if="settings.orbits.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearSatsOrbits()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: orbitOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="orbitOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in orbitItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.orbits.includes(it.id) }"
                @click="overlays.toggleSatsOrbit(it.id)"
              >
                <i class="box" :class="{ checked: settings.orbits.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div class="sec-label legend-sec">{{ t('sats.legend') }}</div>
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
import {
  BASE_COLOR_SWATCHES,
  SATS_ORBIT_COLORS,
  SATS_ORBIT_KEYS,
  useOverlaysStore,
  type SatsOrbitKey,
} from '@/stores/overlays';
import { satcatOwnerLabel } from '@/utils/satcatOwners';
import { useI18n } from '@/composables/useI18n';

const FACET_LIMIT = 80;

const { t, locale } = useI18n();
const overlays = useOverlaysStore();
const swatches = BASE_COLOR_SWATCHES;

const settings = computed(() => overlays.satsSettings);
const facets = computed(() => overlays.satsFacets);
const sliderPct = computed(() => {
  const min = 3;
  const max = 18;
  const v = settings.value.pixelSize;
  return `${((v - min) / (max - min)) * 100}%`;
});

const nameOpen = ref(true);
const noradOpen = ref(false);
const ownerOpen = ref(true);
const objectOpen = ref(false);
const orbitOpen = ref(true);

const nameQuery = ref('');
const noradQuery = ref('');
const ownerQuery = ref('');
const objectQuery = ref('');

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
  if (opts?.requireQuery && !q) {
    return selected.slice(0, FACET_LIMIT);
  }
  const matched = q
    ? list.filter((x) => x.toLowerCase().includes(q))
    : list;
  const head = [
    ...selected.filter((x) => matched.includes(x) || selectedSet.has(x)),
    ...matched.filter((x) => !selectedSet.has(x)),
  ];
  // de-dupe while preserving order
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

const nameCountLabel = computed(() =>
  countLabel(settings.value.names.length, facets.value.names.length)
);
const noradCountLabel = computed(() =>
  countLabel(settings.value.norads.length, facets.value.norads.length)
);
const ownerCountLabel = computed(() =>
  countLabel(settings.value.owners.length, facets.value.owners.length)
);
const objectCountLabel = computed(() =>
  countLabel(settings.value.objectIds.length, facets.value.objectIds.length)
);
const orbitCountLabel = computed(() =>
  countLabel(settings.value.orbits.length, SATS_ORBIT_KEYS.length)
);

const visibleNames = computed(() =>
  pickFacet(facets.value.names, nameQuery.value, settings.value.names, {
    requireQuery: true,
  })
);
const visibleNorads = computed(() =>
  pickFacet(facets.value.norads, noradQuery.value, settings.value.norads, {
    requireQuery: true,
  })
);
const visibleOwners = computed(() =>
  pickFacet(facets.value.owners, ownerQuery.value, settings.value.owners)
);
const visibleObjectIds = computed(() =>
  pickFacet(facets.value.objectIds, objectQuery.value, settings.value.objectIds, {
    requireQuery: true,
  })
);

const orbitItems = computed(() => {
  void locale.value;
  return SATS_ORBIT_KEYS.map((id) => ({
    id,
    label: t(`sats.orbit.${id}`),
  }));
});

const legendItems = computed(() => {
  void locale.value;
  return SATS_ORBIT_KEYS.map((id: SatsOrbitKey) => ({
    id,
    color: SATS_ORBIT_COLORS[id],
    label: t(`sats.orbit.${id}`),
  }));
});

function ownerLabel(code: string) {
  void locale.value;
  const label = satcatOwnerLabel(code, locale.value);
  return label === code ? code : `${label} (${code})`;
}

function onSize(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchSatsSettings({ pixelSize: Math.max(3, Math.min(18, Math.round(n))) });
}

function reset() {
  overlays.resetSatsSettings();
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
  background: #67e8f9;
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
    var(--slider-color, #67e8f9) 0%,
    var(--slider-color, #67e8f9) var(--slider-pct, 50%),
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
  background: var(--slider-color, #67e8f9);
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
