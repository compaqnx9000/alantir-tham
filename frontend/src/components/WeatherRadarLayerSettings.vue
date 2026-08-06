<template>
  <section class="layer-settings" role="dialog" :aria-label="t('overlays.settingsTitle')">
    <header class="ls-head">
      <div class="ls-title">
        <i class="accent" />
        <span>{{ t('overlays.settingsTitle') }}</span>
        <span class="ls-layer gotham-mono">{{ t('layer.radar') }}</span>
      </div>
      <div class="ls-actions">
        <button type="button" class="close" :title="t('overlays.close')" @click="overlays.closeSettings()">
          ✕
        </button>
      </div>
    </header>

    <div class="ls-body">
      <div class="sec-label legend-sec">{{ t('radar.legend') }}</div>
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
import { useOverlaysStore } from '@/stores/overlays';
import { useI18n } from '@/composables/useI18n';

/** Representative colors from RainViewer Universal Blue (scheme 2). */
const LEGEND = [
  { id: 'light', color: '#4fc3f7', labelKey: 'radar.light' },
  { id: 'moderate', color: '#66bb6a', labelKey: 'radar.moderate' },
  { id: 'heavy', color: '#ff9800', labelKey: 'radar.heavy' },
  { id: 'intense', color: '#ef5350', labelKey: 'radar.intense' },
  { id: 'extreme', color: '#e040fb', labelKey: 'radar.extreme' },
] as const;

const { t, locale } = useI18n();
const overlays = useOverlaysStore();

const legendItems = computed(() => {
  void locale.value;
  return LEGEND.map((it) => ({
    id: it.id,
    color: it.color,
    label: t(it.labelKey),
  }));
});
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
  border-radius: 1px;
  background: #f2c94c;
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
  padding: 0.55rem 0.65rem 0.7rem;
  overflow: auto;
}

.sec-label {
  margin: 0 0 0.45rem;
  font-size: 10px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #6a707a;
}

.legend-sec {
  margin-top: 0;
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
