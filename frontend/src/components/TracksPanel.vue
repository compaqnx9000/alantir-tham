<template>
  <aside
    v-if="open"
    v-draggable-panel
    class="tracks-panel"
    role="dialog"
    :aria-label="t('tracks.panelTitle')"
  >
    <header class="tp-head">
      <span class="gotham-label">{{ t('tracks.panelTitle') }}</span>
      <div class="tp-right">
        <span class="cnt gotham-mono">{{ store.tracks.length }}</span>
        <button type="button" class="ghost" :disabled="store.loading" @click="refresh">
          {{ t('tracks.refresh') }}
        </button>
        <button type="button" class="close" :title="t('tracks.close')" @click="emit('close')">
          ✕
        </button>
      </div>
    </header>

    <div class="tp-body">
      <div v-if="store.loading && !store.tracks.length" class="hint">{{ t('tracks.loading') }}</div>
      <div v-else-if="!store.tracks.length" class="hint">{{ t('tracks.empty') }}</div>
      <ul v-else class="list">
        <li v-for="track in store.tracks" :key="track.id">
          <button
            type="button"
            class="row"
            :class="{ geo: hasGeo(track) }"
            :disabled="!hasGeo(track)"
            @click="onPick(track)"
          >
            <div class="row-top">
              <strong>{{ track.platform_name || track.id }}</strong>
              <time class="gotham-mono">{{ fmtTime(track.latest_time) }}</time>
            </div>
            <div class="meta gotham-mono">
              SPD {{ track.latest_speed?.toFixed(1) ?? '—' }}
              <span class="sep">|</span>
              HDG {{ track.latest_heading?.toFixed(0) ?? '—' }}
            </div>
            <div v-if="hasGeo(track)" class="geo gotham-mono">
              {{ track.latest_lat!.toFixed(4) }}, {{ track.latest_lon!.toFixed(4) }}
              <span class="goto">→ {{ t('tracks.locate') }}</span>
            </div>
          </button>
        </li>
      </ul>
    </div>

    <footer class="tp-foot gotham-mono">{{ t('tracks.hint') }}</footer>
  </aside>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { useTrackStore } from '@/stores/tracks';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useI18n } from '@/composables/useI18n';
import type { Track } from '@/types/track';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useI18n();
const store = useTrackStore();
const selectedObject = useSelectedObjectStore();

function hasGeo(track: Track) {
  return (
    track.latest_lat != null &&
    track.latest_lon != null &&
    Number.isFinite(track.latest_lat) &&
    Number.isFinite(track.latest_lon)
  );
}

function fmtTime(value: string) {
  try {
    return new Date(value).toLocaleTimeString();
  } catch {
    return value;
  }
}

function onPick(track: Track) {
  if (!hasGeo(track)) return;
  selectedObject.flyTo = { lat: track.latest_lat!, lng: track.latest_lon! };
}

async function refresh() {
  await store.fetchTracks();
}

watch(
  () => props.open,
  (on) => {
    if (on) void refresh();
  },
  { immediate: true }
);
</script>

<style scoped>
.tracks-panel {
  position: absolute;
  top: 58px;
  right: 16px;
  z-index: 28;
  width: min(320px, calc(100vw - 48px));
  max-height: min(560px, calc(100vh - 96px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  color: #e8e2d2;
}

.tp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: #0c0e12;
  cursor: grab;
}

.tp-right {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.cnt {
  font-size: 10px;
  color: var(--gotham-accent);
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  padding: 0.2rem 0.4rem;
  cursor: pointer;
}

.ghost:hover:not(:disabled) {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.4);
}

.close {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: #8b8790;
  cursor: pointer;
}

.close:hover {
  color: var(--gotham-accent);
}

.tp-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.45rem;
}

.hint {
  padding: 0.75rem 0.35rem;
  font-size: 11px;
  color: #6a707a;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.row {
  width: 100%;
  text-align: left;
  padding: 0.5rem 0.55rem;
  border: 1px solid transparent;
  border-left: 2px solid rgba(232, 200, 74, 0.55);
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.02);
  color: inherit;
  cursor: default;
}

.row.geo {
  cursor: pointer;
}

.row.geo:hover {
  background: rgba(212, 160, 23, 0.08);
  border-color: rgba(212, 160, 23, 0.25);
  border-left-color: #d4a017;
}

.row-top {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}

.row-top strong {
  font-size: 12px;
  font-weight: 600;
}

.row-top time {
  font-size: 10px;
  color: #6a707a;
}

.meta {
  margin-top: 0.25rem;
  font-size: 10px;
  color: #9a958c;
}

.sep {
  margin: 0 0.3rem;
  color: #5c5863;
}

.geo {
  margin-top: 0.25rem;
  font-size: 10px;
  color: #6a8a9e;
  display: flex;
  justify-content: space-between;
}

.goto {
  color: var(--gotham-accent);
}

.tp-foot {
  padding: 0.4rem 0.7rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
  font-size: 10px;
  color: #6a707a;
}
</style>
