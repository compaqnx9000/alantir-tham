<template>
  <div
    class="mission-clock"
    :class="{ scrub: clock.isScrubbing }"
    role="group"
    :aria-label="t('mission.title')"
    @click.stop
  >
    <div class="mc-head">
      <span class="mode gotham-mono" :class="{ live: clock.isLive }">
        {{ clock.isLive ? t('mission.live') : t('mission.scrub') }}
      </span>
      <span class="time gotham-mono">{{ clock.displayLabel }}</span>
      <div class="actions">
        <button
          v-if="clock.isLive"
          type="button"
          class="btn"
          @click="clock.enterScrub()"
        >
          {{ t('mission.pause') }}
        </button>
        <button
          v-else
          type="button"
          class="btn primary"
          @click="clock.goLive()"
        >
          {{ t('mission.goLive') }}
        </button>
        <button type="button" class="btn close" :title="t('mission.close')" @click="emitClose">
          ✕
        </button>
      </div>
    </div>
    <div class="mc-body">
      <span class="edge gotham-mono">-{{ clock.rangeHours }}h</span>
      <input
        class="slider"
        type="range"
        min="0"
        max="1000"
        :value="clock.sliderPermille"
        :disabled="clock.isLive"
        @input="onSlider"
      />
      <span class="edge gotham-mono">{{ t('mission.now') }}</span>
    </div>
    <div class="mc-foot">
      <label class="range">
        <span>{{ t('mission.range') }}</span>
        <select
          :value="clock.rangeHours"
          @change="onRange"
        >
          <option :value="1">1h</option>
          <option :value="3">3h</option>
          <option :value="6">6h</option>
          <option :value="12">12h</option>
          <option :value="24">24h</option>
          <option :value="48">48h</option>
        </select>
      </label>
      <span class="hint">{{ t('mission.hint') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useMissionClockStore } from '@/stores/missionClock';
import { useI18n } from '@/composables/useI18n';

const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const clock = useMissionClockStore();

function onSlider(e: Event) {
  const v = Number((e.target as HTMLInputElement).value);
  clock.setSliderPermille(v);
}

function onRange(e: Event) {
  clock.setRangeHours(Number((e.target as HTMLSelectElement).value));
}

function emitClose() {
  clock.closePanel();
  emit('close');
}
</script>

<style scoped>
.mission-clock {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 101;
  width: min(420px, calc(100vw - 32px));
  padding: 0.55rem 0.75rem 0.5rem;
  background: rgba(12, 14, 18, 0.96);
  border: 1px solid rgba(0, 255, 157, 0.45);
  border-radius: 8px;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.55);
  color: #e8e8e8;
  pointer-events: auto;
}

.mission-clock.scrub {
  border-color: rgba(212, 160, 23, 0.55);
}

.mc-head {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 0.35rem;
}

.mode {
  font-size: 10px;
  letter-spacing: 0.12em;
  padding: 0.15rem 0.4rem;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 3px;
  color: #c8b06a;
}

.mode.live {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.4);
}

.time {
  flex: 1;
  font-size: 12px;
  color: #d0d4d8;
}

.actions {
  display: flex;
  gap: 0.35rem;
}

.btn {
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: transparent;
  color: #c8c8c8;
  font-size: 10px;
  letter-spacing: 0.08em;
  padding: 0.25rem 0.5rem;
  border-radius: 3px;
  cursor: pointer;
}

.btn:hover {
  border-color: rgba(255, 255, 255, 0.35);
  color: #fff;
}

.btn.primary {
  border-color: rgba(0, 255, 157, 0.45);
  color: #00ff9d;
}

.btn.close {
  width: 22px;
  padding: 0.25rem 0;
  color: #7a8088;
}

.mc-body {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 0.45rem;
  align-items: center;
}

.edge {
  font-size: 9px;
  color: #6a7078;
  letter-spacing: 0.06em;
}

.slider {
  width: 100%;
  accent-color: #d4a017;
  cursor: pointer;
}

.slider:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.mc-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 0.35rem;
}

.range {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 10px;
  color: #8a9098;
}

.range select {
  background: #161920;
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #d0d4d8;
  border-radius: 3px;
  font-size: 10px;
  padding: 0.1rem 0.25rem;
}

.hint {
  font-size: 9px;
  color: #5c6270;
  letter-spacing: 0.04em;
  text-align: right;
  max-width: 240px;
}
</style>
