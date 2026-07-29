<template>
  <div class="iot-page">
    <aside class="sidebar">
      <div class="brand" @click="$router.push('/')">态势感知平台</div>
      <nav>
        <div class="nav-item" @click="$router.push('/')">首页</div>
        <div class="nav-item" @click="$router.push('/globe')">三维地球</div>
        <div class="nav-item active">IoT 数据</div>
        <div class="nav-item">告警中心</div>
      </nav>
    </aside>
    <main class="main">
      <header class="topbar">
        <span>IoT 实时数据监控</span>
        <span class="status" :class="ws.connected ? 'online' : 'offline'">
          WebSocket {{ ws.connected ? '已连接' : '未连接' }}
        </span>
        <button @click="handleLogout">退出</button>
      </header>
      <div class="content">
        <IoTSensorList :connected="ws.connected" :loading="store.loading" />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useIotStore } from '@/stores/iot';
import { useWebSocket } from '@/composables/useWebSocket';
import IoTSensorList from '@/components/IoTSensorList.vue';

const auth = useAuthStore();
const router = useRouter();
const store = useIotStore();
const ws = useWebSocket();

onMounted(() => {
  ws.connect();
  store.fetchLatest();
});

watch(
  () => ws.lastMessage.value,
  (msg) => {
    if (msg?.type === 'iot:data') {
      store.addRealtime(msg.payload);
    }
  }
);

function handleLogout() {
  auth.logout();
  ws.disconnect();
  router.push({ name: 'Login' });
}
</script>

<style scoped>
.iot-page {
  display: flex;
  height: 100vh;
}
.sidebar {
  width: 220px;
  background: #001529;
  color: white;
  padding: 1rem;
  flex-shrink: 0;
}
.brand {
  font-size: 1.25rem;
  font-weight: bold;
  margin-bottom: 1.5rem;
  cursor: pointer;
}
.nav-item {
  padding: 0.75rem;
  border-radius: 4px;
  margin-bottom: 0.5rem;
  cursor: pointer;
}
.nav-item.active,
.nav-item:hover {
  background: #1890ff;
}
.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.topbar {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1.5rem;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
}
.status {
  font-size: 0.85rem;
}
.online {
  color: #52c41a;
}
.offline {
  color: #f5222d;
}
.content {
  flex: 1;
  padding: 1.5rem;
  overflow-y: auto;
}
</style>
