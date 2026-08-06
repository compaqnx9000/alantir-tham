<template>
  <div class="timeline">
    <div class="sec-label">{{ t('timeline.title') }}</div>

    <div
      v-if="store.trackLoading && store.trackPoints.length < 2"
      class="muted"
    >
      {{ t('timeline.loading') }}
    </div>
    <div v-else-if="store.trackError && store.trackPoints.length < 2" class="muted err">
      {{ store.trackError }}
    </div>
    <div v-else-if="store.trackPoints.length < 2" class="muted">
      {{ t('timeline.needPoints') }}
      <span v-if="store.trackPoints.length === 1" class="hint">
        · {{ t('timeline.onePoint') }}
      </span>
    </div>

    <template v-else>
      <div class="controls">
        <button type="button" class="btn" :title="t('timeline.prev')" @click="store.stepTrack(-1)">
          ◀
        </button>
        <button
          type="button"
          class="btn play"
          :title="store.trackPlaying ? t('timeline.pause') : t('timeline.play')"
          @click="store.togglePlayback()"
        >
          {{ store.trackPlaying ? '❚❚' : '▶' }}
        </button>
        <button type="button" class="btn" :title="t('timeline.next')" @click="store.stepTrack(1)">
          ▶
        </button>
        <span class="count gotham-mono">
          {{ store.trackIndex + 1 }} / {{ store.trackPoints.length }}
        </span>
      </div>

      <input
        class="scrub"
        type="range"
        min="0"
        :max="store.trackPoints.length - 1"
        :value="store.trackIndex"
        @input="onScrub"
      />

      <div v-if="cursor" class="cursor">
        <div class="time gotham-mono">{{ fmt(cursor.observedAt) }}</div>
        <div class="pos gotham-mono">
          {{ cursor.lat.toFixed(4) }}, {{ cursor.lng.toFixed(4) }}
          <span v-if="cursor.sog != null"> · {{ cursor.sog }} kn</span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useI18n } from '@/composables/useI18n';

const store = useSelectedObjectStore();
const { t } = useI18n();

const cursor = computed(() => store.trackCursor);

function fmt(iso: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, 'Z');
}

function onScrub(ev: Event) {
  const v = Number((ev.target as HTMLInputElement).value);
  store.stopPlayback();
  // Cursor moves on the track polyline; avoid camera fly each tick.
  store.setTrackIndex(v);
}
</script>

<style scoped>
.timeline {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.sec-label {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #67e8f9;
}

.muted {
  font-size: 12px;
  color: #6a707a;
}

.muted.err {
  color: #c45c4a;
}

.hint {
  color: #8b8790;
}

.controls {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.btn {
  width: 28px;
  height: 26px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.03);
  color: #e8e2d2;
  cursor: pointer;
  font-size: 11px;
  border-radius: 2px;
}

.btn:hover {
  border-color: rgba(212, 160, 23, 0.45);
  color: #d4a017;
}

.btn.play {
  width: 36px;
  color: #d4a017;
  border-color: rgba(212, 160, 23, 0.4);
}

.count {
  margin-left: auto;
  font-size: 11px;
  color: #8b8790;
}

.scrub {
  width: 100%;
  accent-color: #d4a017;
  cursor: pointer;
}

.cursor .time {
  font-size: 11px;
  color: #e8e2d2;
}

.cursor .pos {
  font-size: 11px;
  color: #8b8790;
  margin-top: 0.15rem;
}
</style>
