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
        <div class="nav-item active">AI 助手</div>
      </nav>
    </aside>
    <main class="main">
      <header class="topbar">
        <span>AI 态势助手</span>
        <button @click="handleLogout">退出</button>
      </header>
      <div class="chat">
        <div class="messages">
          <div v-for="(msg, idx) in store.messages" :key="idx" class="message" :class="msg.role">
            <div class="bubble">
              <p v-if="msg.role === 'assistant' && msg.type" class="type">{{ msg.type }}</p>
              <p>{{ msg.content }}</p>
            </div>
          </div>
          <div v-if="store.loading" class="message assistant">
            <div class="bubble thinking">AI 思考中...</div>
          </div>
        </div>
        <form class="input-area" @submit.prevent="onAsk">
          <input
            v-model="question"
            type="text"
            placeholder="例如：最近有哪些告警？UAV-001 在哪里？IoT 温度如何？"
            :disabled="store.loading"
          />
          <button type="submit" :disabled="store.loading || !question.trim()">发送</button>
          <button type="button" class="ghost" @click="store.clear">清空</button>
        </form>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useAiStore } from '@/stores/ai';

const auth = useAuthStore();
const router = useRouter();
const store = useAiStore();
const question = ref('');

async function onAsk() {
  const q = question.value.trim();
  if (!q) return;
  question.value = '';
  await store.ask(q);
}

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
.chat {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.messages {
  flex: 1;
  padding: 1.5rem;
  overflow-y: auto;
  background: #f5f6f7;
}
.message {
  margin-bottom: 1rem;
  display: flex;
}
.message.user {
  justify-content: flex-end;
}
.bubble {
  max-width: 70%;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  background: #fff;
  color: #333;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}
.message.user .bubble {
  background: #1890ff;
  color: white;
}
.message.assistant .bubble {
  background: #fff;
}
.type {
  font-size: 0.75rem;
  color: #909399;
  margin-bottom: 0.25rem;
}
.thinking {
  color: #909399;
}
.input-area {
  display: flex;
  gap: 0.5rem;
  padding: 1rem 1.5rem;
  background: #fff;
  border-top: 1px solid #e4e7ed;
}
.input-area input {
  flex: 1;
  padding: 0.75rem;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  font-size: 1rem;
}
.input-area button {
  padding: 0.75rem 1.25rem;
  background: #1890ff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.input-area button.ghost {
  background: transparent;
  color: #606266;
  border: 1px solid #dcdfe6;
}
</style>
