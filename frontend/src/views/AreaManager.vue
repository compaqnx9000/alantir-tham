<template>
  <div class="area-page">
    <aside class="sidebar">
      <div class="brand" @click="router.push('/')">态势感知平台</div>
      <nav>
        <div class="nav-item" @click="router.push('/')">首页</div>
        <div class="nav-item" @click="router.push('/globe')">三维地球</div>
        <div class="nav-item" @click="router.push('/iot')">IoT 数据</div>
        <div class="nav-item active">区域管理</div>
      </nav>
    </aside>
    <main class="main">
      <header class="topbar">
        <span>区域与空间分析</span>
        <button @click="handleLogout">退出</button>
      </header>
      <div class="content">
        <h2>创建区域</h2>
        <form class="area-form" @submit.prevent="onCreate">
          <input v-model="form.name" placeholder="区域名称" required />
          <select v-model="form.type" required>
            <option value="aoi">关注区 (AOI)</option>
            <option value="no_fly">禁飞区</option>
            <option value="mission">任务区</option>
            <option value="zone">通用区域</option>
          </select>
          <textarea
            v-model="coordsText"
            rows="5"
            placeholder='WGS84 坐标数组，例如：[[116.3,39.85],[116.35,39.85],[116.35,39.9],[116.3,39.9],[116.3,39.85]]'
            required
          ></textarea>
          <button type="submit" :disabled="loading">{{ loading ? '创建中...' : '创建区域' }}</button>
          <p v-if="error" class="error">{{ error }}</p>
        </form>

        <h3>现有区域</h3>
        <div v-if="store.loading" class="loading">加载中...</div>
        <div v-for="area in store.areas" :key="area.id" class="area-card">
          <div class="area-info">
            <strong>{{ area.name }}</strong>
            <span class="type">{{ area.type }}</span>
          </div>
          <button @click="store.removeArea(area.id)">删除</button>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useAreasStore } from '@/stores/areas';

const auth = useAuthStore();
const router = useRouter();
const store = useAreasStore();

const form = reactive({ name: '', type: 'aoi' });
const coordsText = ref('');
const loading = ref(false);
const error = ref('');

onMounted(() => {
  store.fetchAreas();
});

async function onCreate() {
  loading.value = true;
  error.value = '';
  try {
    const coordinates = JSON.parse(coordsText.value);
    if (!Array.isArray(coordinates) || coordinates.length < 3) {
      throw new Error('请至少提供 3 个坐标点');
    }
    await store.createArea({
      name: form.name,
      type: form.type,
      coordinates,
    });
    form.name = '';
    coordsText.value = '';
    form.type = 'aoi';
  } catch (err: any) {
    error.value = err.message || '创建失败';
  } finally {
    loading.value = false;
  }
}

function handleLogout() {
  auth.logout();
  router.push({ name: 'Login' });
}
</script>

<style scoped>
.area-page {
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
.content {
  flex: 1;
  padding: 1.5rem;
  overflow-y: auto;
}
.area-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-width: 600px;
  margin-bottom: 2rem;
}
.area-form input,
.area-form select,
.area-form textarea {
  padding: 0.75rem;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  font-size: 1rem;
}
.area-form button {
  padding: 0.75rem;
  background: #1890ff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.area-form button:disabled {
  background: #a0cfff;
}
.error {
  color: #f56c6c;
}
.area-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  margin-bottom: 0.5rem;
  background: #fff;
}
.area-info strong {
  margin-right: 0.5rem;
}
.type {
  color: #909399;
  font-size: 0.85rem;
}
.area-card button {
  padding: 0.4rem 0.75rem;
  background: #f56c6c;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.loading {
  color: #909399;
}
</style>
