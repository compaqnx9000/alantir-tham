<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.border') }}</span>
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

      <!-- Port status -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="portOpen = !portOpen">
          <span class="k">{{ t('border.filterPortStatus') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ portCountLabel }}</span>
            <button
              v-if="settings.portStatuses.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearBorderPortStatuses()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: portOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="portOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="s in facets.portStatuses" :key="s">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.portStatuses.includes(s) }"
                @click="overlays.toggleBorderPortStatus(s)"
              >
                <i class="box" :class="{ checked: settings.portStatuses.includes(s) }" />
                <span>{{ s }}</span>
              </button>
            </li>
            <li v-if="!facets.portStatuses.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Hours -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="hoursOpen = !hoursOpen">
          <span class="k">{{ t('border.filterHours') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ hoursCountLabel }}</span>
            <button
              v-if="settings.hours.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearBorderHours()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: hoursOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="hoursOpen" class="multi-panel">
          <input
            v-model="hoursQuery"
            type="search"
            class="multi-search"
            :placeholder="t('overlays.filterSearchPhShort')"
          />
          <ul class="multi-list multi-list-scroll">
            <li v-for="h in filteredHours" :key="h">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.hours.includes(h) }"
                @click="overlays.toggleBorderHours(h)"
              >
                <i class="box" :class="{ checked: settings.hours.includes(h) }" />
                <span>{{ h }}</span>
              </button>
            </li>
            <li v-if="!filteredHours.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Passenger wait -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="passWaitOpen = !passWaitOpen">
          <span class="k">{{ t('border.filterPassengerWait') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ passWaitCountLabel }}</span>
            <button
              v-if="settings.passengerWaits.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearBorderPassengerWaits()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: passWaitOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="passWaitOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in waitItems" :key="`pw-${it.id}`">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.passengerWaits.includes(it.id) }"
                @click="overlays.toggleBorderPassengerWait(it.id)"
              >
                <i class="box" :class="{ checked: settings.passengerWaits.includes(it.id) }" />
                <span>{{ it.label }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Passenger status -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="passStatusOpen = !passStatusOpen">
          <span class="k">{{ t('border.filterPassengerStatus') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ passStatusCountLabel }}</span>
            <button
              v-if="settings.passengerStatuses.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearBorderPassengerStatuses()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: passStatusOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="passStatusOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="s in facets.passengerStatuses" :key="s">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.passengerStatuses.includes(s) }"
                @click="overlays.toggleBorderPassengerStatus(s)"
              >
                <i class="box" :class="{ checked: settings.passengerStatuses.includes(s) }" />
                <span>{{ s }}</span>
              </button>
            </li>
            <li v-if="!facets.passengerStatuses.length" class="empty">{{ t('overlays.filterNoMatch') }}</li>
          </ul>
        </div>
      </div>

      <!-- Commercial wait -->
      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="comWaitOpen = !comWaitOpen">
          <span class="k">{{ t('border.filterCommercialWait') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ comWaitCountLabel }}</span>
            <button
              v-if="settings.commercialWaits.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearBorderCommercialWaits()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: comWaitOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="comWaitOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in waitItems" :key="`cw-${it.id}`">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.commercialWaits.includes(it.id) }"
                @click="overlays.toggleBorderCommercialWait(it.id)"
              >
                <i class="box" :class="{ checked: settings.commercialWaits.includes(it.id) }" />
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
import { useOverlaysStore } from '@/stores/overlays';
import { BORDER_WAIT_BUCKET_KEYS } from '@/types/borderWait';
import { useI18n } from '@/composables/useI18n';

const { t, locale } = useI18n();
const overlays = useOverlaysStore();

const settings = computed(() => overlays.borderSettings);
const facets = computed(() => overlays.borderFacets);
const sliderPct = computed(() => {
  const min = 3;
  const max = 18;
  const v = settings.value.pixelSize;
  return `${((v - min) / (max - min)) * 100}%`;
});

const portOpen = ref(true);
const hoursOpen = ref(false);
const passWaitOpen = ref(false);
const passStatusOpen = ref(false);
const comWaitOpen = ref(false);
const hoursQuery = ref('');

const waitItems = computed(() => {
  void locale.value;
  return BORDER_WAIT_BUCKET_KEYS.map((id) => ({
    id,
    label: t(`border.wait.${id}`),
  }));
});

function countLabel(selected: number, total: number) {
  void locale.value;
  if (!selected) return t('overlays.filterAll');
  return `${selected}/${total || '—'}`;
}

const portCountLabel = computed(() =>
  countLabel(settings.value.portStatuses.length, facets.value.portStatuses.length)
);
const hoursCountLabel = computed(() =>
  countLabel(settings.value.hours.length, facets.value.hours.length)
);
const passWaitCountLabel = computed(() =>
  countLabel(settings.value.passengerWaits.length, BORDER_WAIT_BUCKET_KEYS.length)
);
const passStatusCountLabel = computed(() =>
  countLabel(settings.value.passengerStatuses.length, facets.value.passengerStatuses.length)
);
const comWaitCountLabel = computed(() =>
  countLabel(settings.value.commercialWaits.length, BORDER_WAIT_BUCKET_KEYS.length)
);

const filteredHours = computed(() => {
  const q = hoursQuery.value.trim().toLowerCase();
  const list = facets.value.hours;
  if (!q) return list;
  return list.filter((h) => h.toLowerCase().includes(q));
});

function onSize(raw: string) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  overlays.patchBorderSettings({ pixelSize: Math.max(3, Math.min(18, Math.round(n))) });
}

function reset() {
  overlays.resetBorderSettings();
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
  background: #e6a23c;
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
    #e6a23c 0%,
    #e6a23c var(--slider-pct, 50%),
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
  background: #e6a23c;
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
</style>
