<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.gps') }}</span>
      </div>
      <div class="ls-actions">
        <button type="button" class="ghost" @click="reset">{{ t('overlays.reset') }}</button>
        <button type="button" class="close" :title="t('overlays.close')" @click="overlays.closeSettings()">
          ✕
        </button>
      </div>
    </header>

    <div class="ls-body">
      <div class="sec-label">{{ t('overlays.filters') }}</div>

      <div class="field multi-field">
        <button type="button" class="multi-toggle" @click="levelOpen = !levelOpen">
          <span class="k">{{ t('gps.level') }}</span>
          <span class="multi-meta">
            <span class="count gotham-mono">{{ levelCountLabel }}</span>
            <button
              v-if="settings.levels.length"
              type="button"
              class="clr"
              @click.stop="overlays.clearGpsLevels()"
            >
              {{ t('overlays.filterClr') }}
            </button>
            <span class="caret" :class="{ open: levelOpen }" aria-hidden="true">▼</span>
          </span>
        </button>
        <div v-show="levelOpen" class="multi-panel">
          <ul class="multi-list">
            <li v-for="it in levelItems" :key="it.id">
              <button
                type="button"
                class="multi-item"
                :class="{ on: settings.levels.includes(it.id) }"
                @click="overlays.toggleGpsLevel(it.id)"
              >
                <i class="box" :class="{ checked: settings.levels.includes(it.id) }" />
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
import { GPS_LEVEL_KEYS, useOverlaysStore } from '@/stores/overlays';
import { useI18n } from '@/composables/useI18n';

const { t, locale } = useI18n();
const overlays = useOverlaysStore();

const settings = computed(() => overlays.gpsSettings);
const levelOpen = ref(true);

const levelItems = computed(() => {
  void locale.value;
  return GPS_LEVEL_KEYS.map((id) => ({
    id,
    label: id === 'high' ? t('gps.levelHigh') : t('gps.levelMedium'),
  }));
});

const levelCountLabel = computed(() => {
  void locale.value;
  const n = settings.value.levels.length;
  if (!n) return t('overlays.filterAll');
  return `${n}/${GPS_LEVEL_KEYS.length}`;
});

function reset() {
  overlays.resetGpsSettings();
}
</script>

<style scoped>
.layer-settings {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  max-height: min(28vh, 220px);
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
</style>
