<template>
  <div class="iot-list">
    <div class="header">
      <h3>实时 IoT 数据</h3>
      <span class="badge" :class="connected ? 'online' : 'offline'">
        {{ connected ? '已连接' : '未连接' }}
      </span>
    </div>
    <div v-if="loading" class="loading">加载中...</div>
    <div v-for="item in store.latest" :key="item.id" class="iot-card">
      <div class="iot-title">
        <strong>{{ item.sensor_name || item.sensor_id }}</strong>
        <time>{{ new Date(item.timestamp).toLocaleTimeString() }}</time>
      </div>
      <div class="iot-geo" v-if="item.lon != null && item.lat != null">
        坐标：{{ item.lon.toFixed(5) }}, {{ item.lat.toFixed(5) }}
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
  gap: 0.75rem;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.badge {
  font-size: 0.75rem;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
}
.online {
  background: #52c41a;
  color: white;
}
.offline {
  background: #f5222d;
  color: white;
}
.iot-card {
  background: #f5f6f7;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  padding: 0.75rem;
}
.iot-title {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}
time {
  color: #909399;
  font-size: 0.85rem;
}
.iot-geo {
  color: #606266;
  font-size: 0.85rem;
}
.iot-payload {
  margin: 0.5rem 0 0;
  padding: 0.5rem;
  background: #fff;
  border-radius: 4px;
  font-size: 0.8rem;
  overflow: auto;
}
.loading {
  color: #909399;
  text-align: center;
}
</style>
