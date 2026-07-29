<template>
  <div class="track-list">
    <h3>目标跟踪</h3>
    <div v-if="store.loading" class="loading">加载中...</div>
    <div v-for="track in store.tracks" :key="track.id" class="track-item">
      <strong>{{ track.platform_name }}</strong>
      <time>{{ new Date(track.latest_time).toLocaleTimeString() }}</time>
      <div class="coords" v-if="track.latest_lon != null && track.latest_lat != null">
        {{ track.latest_lon.toFixed(5) }}, {{ track.latest_lat.toFixed(5) }}
      </div>
      <div class="meta">
        速度 {{ track.latest_speed?.toFixed(1) || '-' }} | 航向 {{ track.latest_heading?.toFixed(0) || '-' }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useTrackStore } from '@/stores/tracks';
const store = useTrackStore();
</script>

<style scoped>
.track-list {
  margin-top: 1.5rem;
}
.track-list h3 {
  margin-bottom: 0.75rem;
}
.track-item {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
  padding: 0.75rem;
  margin-bottom: 0.5rem;
  font-size: 0.9rem;
}
.track-item strong {
  display: block;
  color: #fff;
}
time {
  color: #909399;
  font-size: 0.8rem;
}
.coords,
.meta {
  color: #c0c4cc;
  font-size: 0.8rem;
  margin-top: 0.25rem;
}
.loading {
  color: #909399;
}
</style>
