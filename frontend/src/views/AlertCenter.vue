<template>
  <WorkspacePage eyebrow="OPERATIONS" title="告警规则">
    <template #actions>
      <button
        type="button"
        class="ghost"
        @click="router.push({ path: '/globe', query: { alerts: '1' } })"
      >
        实时馈送 →
      </button>
      <button type="button" class="primary" :disabled="triggering" @click="onTriggerEntry">
        {{ triggering ? '触发中...' : '模拟进入禁飞区' }}
      </button>
    </template>

    <p v-if="triggerMsg" class="trigger-msg gotham-mono">{{ triggerMsg }}</p>

    <div class="columns">
      <section class="col rules-col">
        <h2>创建规则</h2>
        <form class="form" @submit.prevent="onCreateRule">
          <input v-model="ruleForm.name" placeholder="规则名称" required />
          <select v-model="ruleForm.rule_type" required @change="onRuleTypeChange">
            <option value="area">区域地理（进入/离开/驻留）</option>
            <option value="proximity">船↔设施接近</option>
            <option value="custom">IoT 阈值</option>
          </select>

          <template v-if="ruleForm.rule_type === 'area'">
            <select v-model="ruleForm.area_id" required>
              <option value="">选择区域</option>
              <option v-for="area in areasStore.areas" :key="area.id" :value="area.id">
                {{ area.name }}
              </option>
            </select>
            <select v-model="ruleForm.area_mode" required>
              <option value="enter">进入</option>
              <option value="leave">离开</option>
              <option value="dwell">驻留</option>
            </select>
            <input
              v-if="ruleForm.area_mode === 'dwell'"
              v-model.number="ruleForm.dwell_minutes"
              type="number"
              min="1"
              max="1440"
              placeholder="驻留分钟"
              required
            />
          </template>

          <template v-else-if="ruleForm.rule_type === 'proximity'">
            <input
              v-model.number="ruleForm.distance_meters"
              type="number"
              min="50"
              max="50000"
              placeholder="接近距离（米）"
              required
            />
            <input
              v-model.number="ruleForm.cooldown_minutes"
              type="number"
              min="1"
              max="1440"
              placeholder="冷却分钟"
              required
            />
            <p class="hint">主体默认 vessel，对端默认 facility（PostGIS ST_DWithin）</p>
          </template>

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
            <input
              v-model.number="ruleForm.conditions.threshold"
              type="number"
              placeholder="阈值"
              required
            />
          </div>
          <input
            v-model.number="ruleForm.severity"
            type="number"
            min="1"
            max="5"
            placeholder="严重等级 1-5"
            required
          />
          <select v-model="ruleForm.sop_template_id">
            <option value="">SOP 模板（默认）</option>
            <option v-for="tpl in sopTemplates" :key="tpl.id" :value="tpl.id">
              {{ tpl.name }}{{ tpl.isDefault ? ' ★' : '' }}
            </option>
          </select>
          <input
            v-model.number="ruleForm.sla_resolve_minutes"
            type="number"
            min="5"
            max="10080"
            placeholder="SLA 办结分钟（空=按等级）"
          />
          <input
            v-model.number="ruleForm.sla_ack_minutes"
            type="number"
            min="1"
            max="1440"
            placeholder="SLA 确认分钟（可选）"
          />
          <label class="checkbox">
            <input v-model="ruleForm.enabled" type="checkbox" />
            启用规则
          </label>
          <button type="submit" :disabled="rulesStore.loading">
            {{ rulesStore.loading ? '创建中...' : '创建规则' }}
          </button>
        </form>

        <h3>已配置 <span class="cnt gotham-mono">{{ rulesStore.rules.length }}</span></h3>
        <div class="rules-scroll">
          <div v-if="!rulesStore.rules.length" class="muted">暂无规则</div>
          <div v-for="rule in rulesStore.rules" :key="rule.id" class="rule-card">
            <div>
              <strong>{{ rule.name }}</strong>
              <span class="meta gotham-mono">
                {{ ruleMeta(rule) }} · L{{ rule.severity }}
                <template v-if="rule.sla_resolve_minutes"> · SLA {{ rule.sla_resolve_minutes }}m</template>
                <template v-if="sopName(rule.sop_template_id)"> · {{ sopName(rule.sop_template_id) }}</template>
              </span>
            </div>
            <div class="rule-actions">
              <button
                type="button"
                class="ghost"
                :class="{ on: watchlist.isWatching('alert_rule', rule.id) }"
                @click="toggleRuleWatch(rule)"
              >
                {{
                  watchlist.isWatching('alert_rule', rule.id)
                    ? t('watchlist.watching')
                    : t('watchlist.watch')
                }}
              </button>
              <button type="button" @click="rulesStore.remove(rule.id)">删除</button>
            </div>
          </div>
        </div>
      </section>

      <section class="col tasks-col">
        <div class="section-head">
          <h2>处置任务</h2>
          <button type="button" class="ghost" @click="loadTasks">刷新</button>
        </div>
        <div class="tasks-scroll">
          <div v-if="tasksLoading" class="muted">加载任务…</div>
          <div v-else-if="!tasks.length" class="muted">
            暂无任务 — 在地球告警馈送中「创建任务」
          </div>
          <div v-for="task in tasks" :key="task.id" class="task-card">
            <div class="task-main">
              <div class="row">
                <strong>{{ task.title }}</strong>
                <span v-if="task.escalatedAt" class="status overdue">已升级</span>
                <span v-if="task.priority && task.priority !== 'normal'" class="status" :class="task.priority">
                  {{ task.priority }}
                </span>
                <span class="status" :class="task.status">{{ taskStatusText(task.status) }}</span>
              </div>
              <p v-if="task.notes" class="desc">{{ task.notes }}</p>
              <p class="meta gotham-mono">
                {{ task.objectName || '—' }}
                <span v-if="task.alertRuleName"> · {{ task.alertRuleName }}</span>
                · {{ new Date(task.createdAt).toLocaleString() }}
              </p>
            </div>
            <div class="task-actions">
              <button
                v-if="task.status === 'open'"
                type="button"
                @click="onTaskStatus(task.id, 'in_progress')"
              >
                开始
              </button>
              <button
                v-if="task.status === 'open' || task.status === 'in_progress'"
                type="button"
                @click="onTaskStatus(task.id, 'done')"
              >
                办结
              </button>
              <button
                v-if="task.status !== 'cancelled' && task.status !== 'done'"
                type="button"
                @click="onTaskStatus(task.id, 'cancelled')"
              >
                取消
              </button>
              <button
                v-if="task.objectId"
                type="button"
                class="globe-btn"
                @click="openTaskOnGlobe(task)"
              >
                查看地球
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  </WorkspacePage>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAlertRulesStore } from '@/stores/alert-rules';
import { useAreasStore } from '@/stores/areas';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useAlertsStore } from '@/stores/alerts';
import * as alertApi from '@/api/alerts';
import {
  listSopTemplates,
  listTasks,
  updateTask,
  type SopTemplate,
  type Task,
  type TaskStatus,
} from '@/api/tasks';
import WorkspacePage from '@/components/WorkspacePage.vue';
import { useWatchlistStore } from '@/stores/watchlist';
import { useI18n } from '@/composables/useI18n';

const { t } = useI18n();
const router = useRouter();
const rulesStore = useAlertRulesStore();
const areasStore = useAreasStore();
const alertsStore = useAlertsStore();
const selectedObject = useSelectedObjectStore();
const watchlist = useWatchlistStore();
const triggering = ref(false);
const triggerMsg = ref('');
const tasks = ref<Task[]>([]);
const tasksLoading = ref(false);
const sopTemplates = ref<SopTemplate[]>([]);

const ruleForm = reactive({
  name: '',
  rule_type: 'area',
  area_id: '',
  area_mode: 'enter',
  dwell_minutes: 15,
  distance_meters: 2000,
  cooldown_minutes: 30,
  conditions: { path: '', operator: '>', threshold: 0 },
  severity: 3,
  enabled: true,
  sop_template_id: '',
  sla_resolve_minutes: null as number | null,
  sla_ack_minutes: null as number | null,
});

function sopName(id?: string | null) {
  if (!id) return '';
  return sopTemplates.value.find((t) => t.id === id)?.name || '';
}

function onRuleTypeChange() {
  // keep form fields; required attrs gate submit
}

function ruleMeta(rule: { rule_type: string; conditions?: Record<string, any>; area_id?: string | null }) {
  const c = rule.conditions || {};
  if (rule.rule_type === 'area') {
    const mode = String(c.mode || c.type || 'enter');
    if (mode === 'dwell') return `area/${mode} ${c.minutes || '?'}m`;
    return `area/${mode}`;
  }
  if (rule.rule_type === 'proximity') {
    return `approach ${c.distance_meters || '?'}m`;
  }
  if (rule.rule_type === 'custom') {
    return `iot ${c.path || ''} ${c.operator || ''} ${c.threshold ?? ''}`.trim();
  }
  return rule.rule_type;
}
async function loadTasks() {
  tasksLoading.value = true;
  try {
    const res = await listTasks({ limit: 40 });
    tasks.value = res.data?.data || [];
  } catch {
    tasks.value = [];
  } finally {
    tasksLoading.value = false;
  }
}

function openTaskOnGlobe(task: Task) {
  if (!task.objectId) return;
  selectedObject.openById(task.objectId, { title: task.objectName || task.title });
  void router.push({ path: '/globe', query: { alerts: '1' } });
}

async function onTaskStatus(id: string, status: TaskStatus) {
  try {
    await updateTask(id, { status });
    await loadTasks();
  } catch (err) {
    console.warn(err);
  }
}

async function toggleRuleWatch(rule: { id: string; name: string }) {
  try {
    await watchlist.toggleRule(rule.id, rule.name);
  } catch (err) {
    console.warn(err);
  }
}

onMounted(async () => {
  rulesStore.fetch();
  areasStore.fetchAreas();
  void watchlist.refresh();
  loadTasks();
  try {
    const res = await listSopTemplates();
    sopTemplates.value = res.data?.data || [];
  } catch {
    sopTemplates.value = [];
  }
});

async function onCreateRule() {
  const payload: any = {
    name: ruleForm.name,
    rule_type: ruleForm.rule_type,
    severity: ruleForm.severity,
    enabled: ruleForm.enabled,
    sop_template_id: ruleForm.sop_template_id || null,
    sla_resolve_minutes: ruleForm.sla_resolve_minutes || null,
    sla_ack_minutes: ruleForm.sla_ack_minutes || null,
  };
  if (ruleForm.rule_type === 'area') {
    payload.area_id = ruleForm.area_id;
    payload.conditions = {
      mode: ruleForm.area_mode,
      ...(ruleForm.area_mode === 'dwell' ? { minutes: Number(ruleForm.dwell_minutes) || 15 } : {}),
    };
  } else if (ruleForm.rule_type === 'proximity') {
    payload.area_id = null;
    payload.conditions = {
      mode: 'approach',
      distance_meters: Number(ruleForm.distance_meters) || 2000,
      cooldown_minutes: Number(ruleForm.cooldown_minutes) || 30,
      subject_types: ['vessel'],
      peer_types: ['facility'],
    };
  } else {
    payload.conditions = { ...ruleForm.conditions };
  }
  await rulesStore.create(payload);
  ruleForm.name = '';
  ruleForm.area_id = '';
  ruleForm.area_mode = 'enter';
  ruleForm.dwell_minutes = 15;
  ruleForm.distance_meters = 2000;
  ruleForm.cooldown_minutes = 30;
  ruleForm.conditions = { path: '', operator: '>', threshold: 0 };
  ruleForm.severity = 3;
  ruleForm.enabled = true;
  ruleForm.sop_template_id = '';
  ruleForm.sla_resolve_minutes = null;
  ruleForm.sla_ack_minutes = null;
}

async function onTriggerEntry() {
  triggering.value = true;
  triggerMsg.value = '';
  try {
    const { data } = await alertApi.triggerAreaEntry();
    triggerMsg.value = data.message || '已触发进入模拟';
    await alertsStore.fetch();
  } catch (err: any) {
    triggerMsg.value = err?.response?.data?.message || err?.message || '触发失败';
  } finally {
    triggering.value = false;
  }
}

function taskStatusText(status: string) {
  const map: Record<string, string> = {
    open: '待办',
    in_progress: '进行中',
    done: '已办结',
    cancelled: '已取消',
  };
  return map[status] || status;
}
</script>

<style scoped>
.trigger-msg {
  flex-shrink: 0;
  margin: 0 0 0.45rem;
  font-size: 11px;
  color: var(--gotham-accent);
}

.columns {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(280px, 1fr) minmax(280px, 1fr);
  gap: 0.55rem;
}

@media (max-width: 960px) {
  .columns {
    grid-template-columns: 1fr;
    overflow: auto;
  }
}

.col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--gotham-border);
  background: #0c0e12;
  padding: 0.65rem 0.75rem;
  overflow: hidden;
}

.col h2,
.col h3 {
  margin: 0 0 0.65rem;
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gotham-text-muted);
  font-weight: 600;
  flex-shrink: 0;
}

.cnt {
  color: var(--gotham-accent);
  font-size: 11px;
  margin-left: 0.35rem;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 0.85rem;
  flex-shrink: 0;
}

.custom-conditions {
  display: grid;
  grid-template-columns: 1.4fr 0.7fr 0.8fr;
  gap: 0.45rem;
}

.hint {
  margin: 0;
  font-size: 10px;
  color: var(--gotham-text-muted);
  letter-spacing: 0.02em;
}

.checkbox {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 12px;
  color: var(--gotham-text-muted);
}

.rules-scroll,
.tasks-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.rule-card,
.task-card {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 0.7rem;
  border: 1px solid var(--gotham-border);
  margin-bottom: 0.4rem;
  background: rgba(255, 255, 255, 0.02);
}

.rule-actions {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  align-items: stretch;
}

.rule-actions .ghost.on {
  border-color: rgba(94, 200, 200, 0.55);
  color: #5ec8c8;
}

.meta {
  display: block;
  margin-top: 0.25rem;
  color: var(--gotham-text-muted);
  font-size: 11px;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 0.65rem;
  flex-shrink: 0;
}

.section-head h2 {
  margin: 0;
}

.row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.desc {
  margin: 0.35rem 0;
  color: var(--gotham-text-muted);
  font-size: 12px;
}

.status {
  font-size: 10px;
  letter-spacing: 0.06em;
  padding: 0.1rem 0.35rem;
  border: 1px solid var(--gotham-border);
}

.status.open {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.45);
}
.status.in_progress {
  color: #6a8a9e;
  border-color: rgba(106, 138, 158, 0.5);
}
.status.done {
  color: var(--gotham-success);
  border-color: rgba(90, 158, 111, 0.45);
}
.status.cancelled {
  color: var(--gotham-text-dim);
}
.status.overdue,
.status.critical {
  color: #e07a5f;
  border-color: rgba(224, 122, 95, 0.5);
}
.status.high {
  color: #e8c84a;
  border-color: rgba(232, 200, 74, 0.45);
}

.task-main {
  min-width: 0;
  flex: 1;
}

.task-actions {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.task-actions button,
.rule-card button {
  font-size: 11px;
  padding: 0.25rem 0.45rem;
}

.globe-btn {
  border-color: rgba(0, 255, 157, 0.45) !important;
  color: #00ff9d !important;
}

.muted {
  color: var(--gotham-text-muted);
  font-size: 12px;
}

.ghost {
  border: 1px solid var(--gotham-border);
  background: transparent;
  color: var(--gotham-accent);
  font-size: 11px;
  padding: 0.25rem 0.5rem;
  cursor: pointer;
}

.ghost:hover {
  border-color: rgba(212, 160, 23, 0.45);
}
</style>
