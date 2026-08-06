<template>
  <div class="iot-list">
    <div class="header">
      <h3>实时馈送</h3>
      <span class="badge gotham-mono" :class="connected ? 'online' : 'offline'">
        {{ connected ? 'ONLINE' : 'OFFLINE' }}
      </span>
    </div>
    <div v-if="loading" class="loading">加载中...</div>
    <div v-for="item in store.latest" :key="item.id" class="iot-card">
      <div class="iot-title">
        <strong>{{ item.sensor_name || item.sensor_id }}</strong>
        <time class="gotham-mono">{{ new Date(item.timestamp).toLocaleTimeString() }}</time>
      </div>
      <div class="iot-geo gotham-mono" v-if="item.lon != null && item.lat != null">
        {{ item.lon.toFixed(5) }}, {{ item.lat.toFixed(5) }}
      </div>
      <pre class="iot-payload">{{ JSON.stringify(item.value_json, null, 2) }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useIotStore } from '@/stores/iot';

defineProps<{ connected: boolean; loading: boolean }>();
const store = useIotStore();
</script>

<style scoped>
.iot-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header h3 {
  margin: 0;
  font-size: 0.85rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gotham-text-muted);
  font-weight: 600;
}

.badge {
  font-size: 10px;
  letter-spacing: 0.1em;
  padding: 0.2rem 0.45rem;
  border: 1px solid var(--gotham-border);
}

.online {
  color: var(--gotham-success);
  border-color: rgba(90, 158, 111, 0.45);
}

.offline {
  color: var(--gotham-danger);
  border-color: rgba(196, 92, 74, 0.45);
}

.iot-card {
  border: 1px solid var(--gotham-border);
  border-left: 2px solid var(--gotham-info);
  background: rgba(255, 255, 255, 0.02);
  padding: 0.75rem 0.85rem;
}

.iot-title {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.4rem;
}

time {
  color: var(--gotham-text-dim);
  font-size: 11px;
}

.iot-geo {
  color: var(--gotham-text-muted);
  font-size: 11px;
}

.iot-payload {
  margin: 0.5rem 0 0;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--gotham-border);
  background: rgba(0, 0, 0, 0.25);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gotham-text-muted);
  overflow: auto;
}

.loading {
  color: var(--gotham-text-muted);
  font-family: var(--font-mono);
  font-size: 11px;
}
</style>
