<template>
  <div class="globe-page">
    <aside class="sidebar">
      <div class="brand" @click="$router.push('/')">态势感知平台</div>
      <nav>
        <div class="nav-item" @click="$router.push('/')">首页</div>
        <div class="nav-item active">三维地球</div>
      </nav>
      <p class="hint">{{ statusText }}</p>
      <TrackList />
    </aside>
    <main class="globe-container">
      <CesiumGlobe @ready="onViewerReady" />
      <SensorLayer v-if="viewer" :viewer="viewer" />
      <AreaLayer v-if="viewer" :viewer="viewer" />
      <TrackLayer v-if="viewer" :viewer="viewer" />
      <SatelliteLayer v-if="viewer" :viewer="viewer" />
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import CesiumGlobe from '@/components/CesiumGlobe.vue';
import SensorLayer from '@/components/SensorLayer.vue';
import AreaLayer from '@/components/AreaLayer.vue';
import TrackLayer from '@/components/TrackLayer.vue';
import SatelliteLayer from '@/components/SatelliteLayer.vue';
import TrackList from '@/components/TrackList.vue';

const viewer = ref<any>(null);
const statusText = computed(() =>
  viewer.value ? 'Sprint 6 卫星轨迹已就绪' : 'Sprint 6 正在加载卫星轨迹...'
);

function onViewerReady(v: any) {
  viewer.value = v;
}
</script>

<style scoped>
.globe-page {
  display: flex;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}
.sidebar {
  width: 220px;
  background: #001529;
  color: #fff;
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
.hint {
  color: #909399;
  font-size: 0.85rem;
  margin-top: 2rem;
}
.globe-container {
  flex: 1;
  position: relative;
}
</style>
