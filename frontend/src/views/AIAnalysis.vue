<template>
  <div class="ai-page">
    <aside class="sidebar">
      <div class="brand" @click="router.push('/')">态势感知平台</div>
      <nav>
        <div class="nav-item" @click="router.push('/')">首页</div>
        <div class="nav-item" @click="router.push('/globe')">三维地球</div>
        <div class="nav-item" @click="router.push('/iot')">IoT 数据</div>
        <div class="nav-item" @click="router.push('/areas')">区域管理</div>
        <div class="nav-item" @click="router.push('/alerts')">告警中心</div>
        <div class="nav-item" @click="router.push('/ai')">AI 助手</div>
        <div class="nav-item active">AI 分析</div>
      </nav>
    </aside>
    <main class="main">
      <header class="topbar">
        <span>AI 态势分析</span>
        <button @click="handleLogout">退出</button>
      </header>
      <div class="content">
        <div class="question-box">
          <label>可选关注点：</label>
          <input v-model="question" type="text" placeholder="例如：重点关注 UAV-001" />
        </div>
        <div class="actions">
          <button
            v-for="item in types"
            :key="item.key"
            :disabled="store.loading"
            @click="store.run(item.key, question)"
          >
            {{ item.label }}
          </button>
        </div>
        <div v-if="store.loading" class="loading">正在调用大模型分析...</div>
        <div v-else-if="store.result" class="result-card">
          <h3>分析结果</h3>
          <pre>{{ store.result }}</pre>
        </div>
        <div class="history">
          <h3>历史分析</h3>
          <div v-for="(h, idx) in store.history" :key="idx" class="history-card">
            <div class="history-header">
              <span class="type">{{ h.type }}</span>
              <time>{{ h.time }}</time>
            </div>
            <pre>{{ h.result }}</pre>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useAnalysisStore } from '@/stores/analysis';

const auth = useAuthStore();
const router = useRouter();
const store = useAnalysisStore();
const question = ref('');

const types = [
  { key: 'summary', label: '态势摘要' },
  { key: 'anomaly', label: '异常检测' },
  { key: 'forecast', label: '趋势预测' },
  { key: 'report', label: '生成报告' },
];

function handleLogout() {
  auth.logout();
  router.push({ name: 'Login' });
}
</script>

<style scoped>
.ai-page {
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
.question-box {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.question-box input {
  flex: 1;
  padding: 0.5rem;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
}
.actions {
  display: flex;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}
.actions button {
  padding: 0.6rem 1.2rem;
  background: #1890ff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.95rem;
}
.actions button:disabled {
  background: #a0cfff;
}
.loading {
  color: #909399;
  margin-bottom: 1rem;
}
.result-card,
.history-card {
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  padding: 1rem;
  margin-bottom: 1rem;
}
.result-card h3,
.history h3 {
  margin: 0 0 0.75rem 0;
  font-size: 1rem;
}
.result-card pre,
.history-card pre {
  white-space: pre-wrap;
  word-wrap: break-word;
  font-family: inherit;
  line-height: 1.6;
  color: #333;
}
.history-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}
.type {
  font-weight: bold;
  color: #1890ff;
}
time {
  color: #909399;
  font-size: 0.85rem;
}
</style>
