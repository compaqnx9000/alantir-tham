<template>
  <div class="home">
    <aside class="sidebar">
      <div class="brand">态势感知平台</div>
      <nav>
        <div class="nav-item active">首页</div>
        <div class="nav-item">三维地球</div>
        <div class="nav-item">目标跟踪</div>
        <div class="nav-item">告警中心</div>
      </nav>
    </aside>
    <main class="main">
      <header class="topbar">
        <span>欢迎，{{ auth.user?.displayName || auth.user?.username }}</span>
        <span class="role">{{ auth.user?.roles.join(', ') }}</span>
        <button @click="handleLogout">退出</button>
      </header>
      <div class="content">
        <h1>Sprint 1 完成：认证与权限</h1>
        <p>当前用户权限：{{ auth.user?.permissions.join(', ') }}</p>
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
</style>
