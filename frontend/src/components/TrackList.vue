<template>
  <div class="track-list">
    <div class="head">
      <span class="gotham-label">Target Tracks</span>
      <span class="count gotham-mono">{{ store.tracks.length }}</span>
    </div>
    <div v-if="store.loading" class="loading">LOADING...</div>
    <div v-for="track in store.tracks" :key="track.id" class="track-item">
      <div class="row">
        <strong>{{ track.platform_name }}</strong>
        <time class="gotham-mono">{{ formatTime(track.latest_time) }}</time>
      </div>
      <div
        class="coords gotham-mono"
        v-if="track.latest_lon != null && track.latest_lat != null"
      >
        {{ track.latest_lon.toFixed(5) }}, {{ track.latest_lat.toFixed(5) }}
      </div>
      <div class="meta gotham-mono">
        SPD {{ track.latest_speed?.toFixed(1) || '—' }}
        <span class="sep">|</span>
        HDG {{ track.latest_heading?.toFixed(0) || '—' }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useTrackStore } from '@/stores/tracks';
const store = useTrackStore();

function formatTime(value: string) {
  try {
    return new Date(value).toLocaleTimeString();
  } catch {
    return value;
  }
}
</script>

<style scoped>
.track-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 0.25rem;
}

.count {
  font-size: 11px;
  color: var(--gotham-text-dim);
}

.track-item {
  border: 1px solid var(--gotham-border);
  border-left: 2px solid var(--gotham-accent);
  background: rgba(255, 255, 255, 0.02);
  padding: 0.65rem 0.7rem;
}

.row {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  align-items: baseline;
}

.track-item strong {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

time {
  color: var(--gotham-text-dim);
  font-size: 10px;
}

.coords,
.meta {
  color: var(--gotham-text-muted);
  font-size: 11px;
  margin-top: 0.3rem;
}

.sep {
  margin: 0 0.35rem;
  color: var(--gotham-text-dim);
}

.loading {
  color: var(--gotham-text-muted);
  font-family: var(--font-mono);
  font-size: 11px;
}
</style>
