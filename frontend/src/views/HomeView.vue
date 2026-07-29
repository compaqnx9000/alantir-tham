<template>
  <div class="home">
    <aside class="sidebar">
      <div class="brand">态势感知平台</div>
      <nav>
        <div class="nav-item active" @click="router.push('/')">首页</div>
        <div class="nav-item" @click="router.push('/globe')">三维地球</div>
        <div class="nav-item" @click="router.push('/iot')">IoT 数据</div>
        <div class="nav-item" @click="router.push('/areas')">区域管理</div>
        <div class="nav-item" @click="router.push('/alerts')">告警中心</div>
        <div class="nav-item" @click="router.push('/ai')">AI 助手</div>
        <div class="nav-item" @click="router.push('/ai-analysis')">AI 分析</div>
        <div class="nav-item" @click="router.push('/graph')">关联图谱</div>
      </nav>
    </aside>
    <main class="main">
      <header class="topbar">
        <span>欢迎，{{ auth.user?.displayName || auth.user?.username }}</span>
        <span class="role">{{ auth.user?.roles.join(', ') }}</span>
        <button @click="handleLogout">退出</button>
      </header>
      <div class="content">
        <h1>Sprint 1 & 2 & 3 已完成</h1>
        <p>认证与权限 / 数据库与 PostGIS / 三维地球基础</p>
        <p>当前用户权限：{{ auth.user?.permissions.join(', ') }}</p>
        <button class="primary" @click="router.push('/globe')">进入三维地球</button>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();

function handleLogout() {
  auth.logout();
  router.push({ name: 'Login' });
}
</script>

<style scoped>
.home {
  display: flex;
  height: 100vh;
}
.sidebar {
  width: 220px;
  background: #001529;
  color: white;
  padding: 1rem;
}
.brand {
  font-size: 1.25rem;
  font-weight: bold;
  margin-bottom: 1.5rem;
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
.role {
  color: #909399;
  font-size: 0.85rem;
}
.content {
  flex: 1;
  padding: 2rem;
}
.primary {
  margin-top: 1rem;
  padding: 0.75rem 1.5rem;
  background: #1890ff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1rem;
}
</style>
