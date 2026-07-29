<template>
  <div class="graph-page">
    <aside class="sidebar">
      <div class="brand" @click="router.push('/')">态势感知平台</div>
      <nav>
        <div class="nav-item" @click="router.push('/')">首页</div>
        <div class="nav-item" @click="router.push('/globe')">三维地球</div>
        <div class="nav-item" @click="router.push('/iot')">IoT 数据</div>
        <div class="nav-item" @click="router.push('/areas')">区域管理</div>
        <div class="nav-item" @click="router.push('/alerts')">告警中心</div>
        <div class="nav-item" @click="router.push('/ai')">AI 助手</div>
        <div class="nav-item" @click="router.push('/ai-analysis')">AI 分析</div>
        <div class="nav-item active">关联图谱</div>
      </nav>
    </aside>
    <main class="main">
      <header class="topbar">
        <span>多源数据关联图谱</span>
        <button @click="handleLogout">退出</button>
      </header>
      <div class="workspace">
        <div ref="cyRef" class="cy-container"></div>
        <aside class="detail" v-if="store.context || selected">
          <h3>融合上下文</h3>
          <p v-if="selected" class="selected">已选：{{ selected.label }} ({{ selected.type }})</p>
          <pre>{{ JSON.stringify(store.context, null, 2) }}</pre>
        </aside>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useGraphStore } from '@/stores/graph';
import cytoscape from 'cytoscape';

const auth = useAuthStore();
const router = useRouter();
const store = useGraphStore();
const cyRef = ref<HTMLDivElement | null>(null);
const selected = ref<{ id: string; type: string; label: string } | null>(null);

const colors: Record<string, string> = {
  track: '#1890ff',
  sensor: '#52c41a',
  area: '#faad14',
  alert: '#f5222d',
};

onMounted(async () => {
  await store.fetchGraph();
  if (!cyRef.value) return;

  const cy = cytoscape({
    container: cyRef.value,
    elements: [
      ...store.graph.nodes.map((n) => ({
        data: { id: n.id, label: n.label, type: n.type },
      })),
      ...store.graph.edges.map((e) => ({
        data: { id: e.id, source: e.source, target: e.target, label: e.label },
      })),
    ],
    style: [
      {
        selector: 'node',
        style: {
          label: 'data(label)',
          'background-color': '#999',
          'text-valign': 'center',
          'text-halign': 'center',
          color: '#333',
          'font-size': '12px',
          width: 40,
          height: 40,
        },
      },
      {
        selector: 'node[type="track"]',
        style: { 'background-color': colors.track },
      },
      {
        selector: 'node[type="sensor"]',
        style: { 'background-color': colors.sensor },
      },
      {
        selector: 'node[type="area"]',
        style: { 'background-color': colors.area },
      },
      {
        selector: 'node[type="alert"]',
        style: { 'background-color': colors.alert, shape: 'rectangle' },
      },
      {
        selector: 'edge',
        style: {
          width: 2,
          'line-color': '#ccc',
          'target-arrow-color': '#ccc',
          'target-arrow-shape': 'triangle',
          'curve-style': 'bezier',
          label: 'data(label)',
          'font-size': '10px',
        },
      },
    ],
    layout: {
      name: 'cose',
      animate: true,
      fit: true,
      padding: 20,
    },
  });

  cy.on('tap', 'node', async (evt) => {
    const node = evt.target;
    const id = node.id() as string;
    const type = node.data('type') as string;
    const label = node.data('label') as string;
    selected.value = { id, type, label };
    await store.fetchContext(type, id.split(':')[1]);
  });
});

function handleLogout() {
  auth.logout();
  router.push({ name: 'Login' });
}
</script>

<style scoped>
.graph-page {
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
.workspace {
  flex: 1;
  display: flex;
  overflow: hidden;
}
.cy-container {
  flex: 1;
  background: #f5f6f7;
}
.detail {
  width: 360px;
  border-left: 1px solid #e4e7ed;
  padding: 1rem;
  overflow-y: auto;
  background: #fff;
}
.detail h3 {
  margin: 0 0 0.75rem 0;
  font-size: 1rem;
}
.selected {
  color: #1890ff;
  font-weight: bold;
  margin-bottom: 0.75rem;
}
.detail pre {
  white-space: pre-wrap;
  word-wrap: break-word;
  font-size: 0.85rem;
  background: #f5f6f7;
  padding: 0.75rem;
  border-radius: 4px;
}
</style>
