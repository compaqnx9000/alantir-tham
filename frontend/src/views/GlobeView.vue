<template>
  <div class="globe-page">
    <aside class="sidebar">
      <div class="brand" @click="$router.push('/')">态势感知平台</div>
      <nav>
        <div class="nav-item" @click="$router.push('/')">首页</div>
        <div class="nav-item active">三维地球</div>
      </nav>
      <p class="hint">Sprint 3 正在加载三维地球...</p>
    </aside>
    <main class="globe-container">
      <CesiumGlobe />
    </main>
  </div>
</template>

<script setup lang="ts">
import CesiumGlobe from '@/components/CesiumGlobe.vue';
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
