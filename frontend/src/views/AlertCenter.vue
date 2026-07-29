<template>
  <div class="alert-page">
    <aside class="sidebar">
      <div class="brand" @click="router.push('/')">态势感知平台</div>
      <nav>
        <div class="nav-item" @click="router.push('/')">首页</div>
        <div class="nav-item" @click="router.push('/globe')">三维地球</div>
        <div class="nav-item" @click="router.push('/iot')">IoT 数据</div>
        <div class="nav-item" @click="router.push('/areas')">区域管理</div>
        <div class="nav-item active">告警中心</div>
      </nav>
    </aside>
    <main class="main">
      <header class="topbar">
        <span>告警中心</span>
        <span :class="['ws-status', ws.connected ? 'online' : 'offline']">
          WebSocket {{ ws.connected ? '已连接' : '未连接' }}
        </span>
        <button @click="handleLogout">退出</button>
      </header>
      <div class="content">
        <section class="panel">
          <h2>创建告警规则</h2>
          <form class="rule-form" @submit.prevent="onCreateRule">
            <input v-model="ruleForm.name" placeholder="规则名称" required />
            <select v-model="ruleForm.rule_type" required>
              <option value="area">区域（进入禁飞区/任务区）</option>
              <option value="custom">IoT 阈值</option>
            </select>
            <select v-if="ruleForm.rule_type === 'area'" v-model="ruleForm.area_id" required>
              <option value="">选择区域</option>
              <option v-for="area in areasStore.areas" :key="area.id" :value="area.id">{{ area.name }}</option>
            </select>
            <div v-else class="custom-conditions">
              <input v-model="ruleForm.conditions.path" placeholder="字段，例如 temperature" required />
              <select v-model="ruleForm.conditions.operator" required>
                <option value=">">&gt;</option>
                <option value="<">&lt;</option>
                <option value=">=">&gt;=</option>
                <option value="<=">&lt;=</option>
                <option value="=">=</option>
                <option value="!=">!=</option>
              </select>
              <input v-model.number="ruleForm.conditions.threshold" type="number" placeholder="阈值" required />
            </div>
            <input v-model.number="ruleForm.severity" type="number" min="1" max="5" placeholder="严重等级 1-5" required />
            <label class="checkbox">
              <input v-model="ruleForm.enabled" type="checkbox" />
              启用规则
            </label>
            <button type="submit" :disabled="rulesStore.loading">{{ rulesStore.loading ? '创建中...' : '创建规则' }}</button>
          </form>

          <h3>已配置规则</h3>
          <div v-for="rule in rulesStore.rules" :key="rule.id" class="rule-card">
            <div class="rule-info">
              <strong>{{ rule.name }}</strong>
              <span class="type">{{ rule.rule_type }}</span>
              <span class="severity">等级 {{ rule.severity }}</span>
            </div>
            <button @click="rulesStore.remove(rule.id)">删除</button>
          </div>
        </section>

        <section class="panel">
          <h2>
            实时告警
            <select v-model="filterStatus" @change="alertsStore.fetch(filterStatus)">
              <option value="">全部</option>
              <option value="new">未处理</option>
              <option value="ack">已确认</option>
              <option value="resolved">已解决</option>
            </select>
          </h2>
          <div v-if="alertsStore.loading" class="loading">加载中...</div>
          <div v-for="alert in alertsStore.alerts" :key="alert.id" class="alert-card" :class="'sev-' + alert.severity">
            <div class="alert-main">
              <strong>{{ alert.rule_name }}</strong>
              <span class="status" :class="alert.status">{{ statusText(alert.status) }}</span>
              <p class="desc">{{ alert.description }}</p>
              <time>{{ new Date(alert.created_at).toLocaleString() }}</time>
            </div>
            <div class="alert-actions">
              <button v-if="alert.status === 'new'" @click="alertsStore.ack(alert.id, auth.user?.id || '')">确认</button>
              <button v-if="alert.status !== 'resolved'" @click="alertsStore.resolve(alert.id)">解决</button>
            </div>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useAlertsStore } from '@/stores/alerts';
import { useAlertRulesStore } from '@/stores/alert-rules';
import { useAreasStore } from '@/stores/areas';
import { useWebSocket } from '@/composables/useWebSocket';

const auth = useAuthStore();
const router = useRouter();
const alertsStore = useAlertsStore();
const rulesStore = useAlertRulesStore();
const areasStore = useAreasStore();
const ws = useWebSocket();

const filterStatus = ref('');

const ruleForm = reactive({
  name: '',
  rule_type: 'area',
  area_id: '',
  conditions: { path: '', operator: '>', threshold: 0 },
  severity: 3,
  enabled: true,
});

onMounted(() => {
  ws.connect();
  alertsStore.fetch();
  rulesStore.fetch();
  areasStore.fetchAreas();
});

watch(
  () => ws.lastMessage.value,
  (msg) => {
    if (msg?.type === 'alert:new') {
      alertsStore.addAlert(msg.payload as any);
    }
  }
);

async function onCreateRule() {
  const payload: any = {
    name: ruleForm.name,
    rule_type: ruleForm.rule_type,
    severity: ruleForm.severity,
    enabled: ruleForm.enabled,
  };

  if (ruleForm.rule_type === 'area') {
    payload.area_id = ruleForm.area_id;
    payload.conditions = {};
  } else {
    payload.conditions = { ...ruleForm.conditions };
  }

  await rulesStore.create(payload);
  ruleForm.name = '';
  ruleForm.area_id = '';
  ruleForm.conditions = { path: '', operator: '>', threshold: 0 };
  ruleForm.severity = 3;
  ruleForm.enabled = true;
}

function statusText(status: string) {
  const map: Record<string, string> = { new: '未处理', ack: '已确认', resolved: '已解决' };
  return map[status] || status;
}

function handleLogout() {
  auth.logout();
  ws.disconnect();
  router.push({ name: 'Login' });
}
</script>

<style scoped>
.alert-page {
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
.ws-status {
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
.panel {
  margin-bottom: 2rem;
}
.panel h2 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1rem;
}
.rule-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-width: 500px;
  margin-bottom: 1.5rem;
}
.rule-form input,
.rule-form select,
.custom-conditions input,
.custom-conditions select {
  padding: 0.5rem;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  font-size: 0.95rem;
}
.custom-conditions {
  display: flex;
  gap: 0.5rem;
}
.custom-conditions input:first-child,
.custom-conditions select {
  flex: 2;
}
.custom-conditions input:last-child {
  flex: 1;
}
.checkbox {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.95rem;
}
.rule-form button {
  padding: 0.6rem;
  background: #1890ff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.rule-card,
.alert-card {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 0.75rem;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  margin-bottom: 0.5rem;
  background: #fff;
}
.rule-info strong,
.alert-main strong {
  margin-right: 0.5rem;
}
.type,
.severity {
  color: #909399;
  font-size: 0.85rem;
  margin-right: 0.5rem;
}
.desc {
  margin: 0.25rem 0;
  color: #606266;
  font-size: 0.9rem;
}
time {
  color: #909399;
  font-size: 0.8rem;
}
.status {
  font-size: 0.75rem;
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  margin-left: 0.5rem;
}
.status.new {
  background: #f56c6c;
  color: white;
}
.status.ack {
  background: #e6a23c;
  color: white;
}
.status.resolved {
  background: #52c41a;
  color: white;
}
.alert-actions {
  display: flex;
  gap: 0.5rem;
}
.alert-actions button {
  padding: 0.35rem 0.7rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.8rem;
  background: #1890ff;
  color: white;
}
.sev-5 { border-left: 4px solid #f56c6c; }
.sev-4 { border-left: 4px solid #e6a23c; }
.sev-3 { border-left: 4px solid #f7ba2a; }
.sev-2 { border-left: 4px solid #67c23a; }
.sev-1 { border-left: 4px solid #909399; }
.loading {
  color: #909399;
}
</style>
