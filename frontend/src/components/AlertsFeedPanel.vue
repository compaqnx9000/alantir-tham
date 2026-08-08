<template>
  <aside
    v-if="open"
    v-draggable-panel
    class="alerts-panel"
    role="dialog"
    :aria-label="t('alertsFeed.panelTitle')"
  >
    <header class="ap-head">
      <div class="ap-title">
        <span class="pulse" :class="{ on: ws.connected.value }" aria-hidden="true" />
        <span class="gotham-label">{{ t('alertsFeed.panelTitle') }}</span>
      </div>
      <div class="ap-right">
        <span class="link gotham-mono" :class="ws.connected.value ? 'online' : 'offline'">
          {{ ws.connected.value ? t('iot.linkUp') : t('iot.linkDown') }}
        </span>
        <button type="button" class="close" :title="t('alertsFeed.close')" @click="emit('close')">
          ✕
        </button>
      </div>
    </header>

    <div class="ap-toolbar">
      <select v-model="filterStatus" @change="alerts.fetch(filterStatus)">
        <option value="">{{ t('alertsFeed.all') }}</option>
        <option value="new">{{ t('alertsFeed.new') }}</option>
        <option value="ack">{{ t('alertsFeed.ack') }}</option>
        <option value="resolved">{{ t('alertsFeed.resolved') }}</option>
      </select>
      <button type="button" class="ghost" :disabled="alerts.loading" @click="refresh">
        {{ t('alertsFeed.refresh') }}
      </button>
      <button type="button" class="ghost rules" @click="goRules">{{ t('alertsFeed.rules') }}</button>
    </div>

    <div class="ap-meta gotham-mono">
      <span>{{ t('alertsFeed.feed') }}</span>
      <span>{{ alerts.visibleAlerts.length }}</span>
    </div>

    <div class="ap-body">
      <div v-if="alerts.loading && !alerts.visibleAlerts.length" class="hint">{{ t('alertsFeed.loading') }}</div>
      <div v-else-if="!alerts.visibleAlerts.length" class="hint">{{ t('alertsFeed.empty') }}</div>
      <ul v-else class="list">
        <li v-for="a in alerts.visibleAlerts" :key="a.id" class="card" :class="'sev-' + a.severity">
          <div class="row">
            <strong>{{ a.rule_name || t('alertToast.unnamed') }}</strong>
            <span class="status" :class="a.status">{{ statusText(a.status) }}</span>
          </div>
          <div class="badges">
            <span class="sev gotham-mono">L{{ a.severity }}</span>
            <span
              v-if="slaLabel(a)"
              class="sla"
              :class="alertSlaState(a)"
            >{{ slaLabel(a) }}</span>
          </div>
          <p class="desc">{{ a.description }}</p>
          <time class="gotham-mono">{{ fmt(a.created_at) }}</time>
          <div class="acts">
            <button
              type="button"
              class="investigate"
              :disabled="investigatingId === a.id"
              @click="investigate(a)"
            >
              {{ investigatingId === a.id ? '…' : t('alertsFeed.investigate') }}
            </button>
            <button
              v-if="a.status === 'new'"
              type="button"
              @click="alerts.ack(a.id, auth.user?.id || '')"
            >
              {{ t('alertToast.ack') }}
            </button>
            <button
              v-if="a.status !== 'resolved'"
              type="button"
              @click="alerts.resolve(a.id)"
            >
              {{ t('alertsFeed.resolve') }}
            </button>
            <button
              type="button"
              class="locate"
              :disabled="!canLocateAlert(a) || locatingId === a.id"
              @click="locate(a)"
            >
              {{ locatingId === a.id ? '…' : t('alertToast.locate') }}
            </button>
            <button
              type="button"
              class="near"
              :disabled="!canNearAlert(a) || nearId === a.id"
              @click="near(a)"
            >
              {{ nearId === a.id ? '…' : t('alertsFeed.near') }}
            </button>
            <button
              type="button"
              :disabled="taskingId === a.id"
              @click="createTask(a)"
            >
              {{ taskingId === a.id ? '…' : t('alertsFeed.task') }}
            </button>
            <button
              type="button"
              class="pin"
              :disabled="!canLocateAlert(a) || pinningId === a.id"
              @click="pinAlert(a)"
            >
              {{ pinningId === a.id ? '…' : t('alertsFeed.pin') }}
            </button>
          </div>
          <p v-if="actionMsg[a.id]" class="action-msg gotham-mono">{{ actionMsg[a.id] }}</p>
        </li>
      </ul>
    </div>

    <footer class="ap-foot gotham-mono">{{ t('alertsFeed.hint') }}</footer>
  </aside>
</template>

<script setup lang="ts">
import { onUnmounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import { useWebSocket } from '@/composables/useWebSocket';
import { useAlertsStore } from '@/stores/alerts';
import { useAuthStore } from '@/stores/auth';
import { useAreasStore } from '@/stores/areas';
import { useInvestigationStore } from '@/stores/investigation';
import { useTasksUiStore } from '@/stores/tasksUi';
import { createTaskFromAlert } from '@/api/tasks';
import type { Alert } from '@/types/alert';
import {
  canLocateAlert,
  canNearAlert,
  locateAlert,
  openAlertNear,
  resolveAlertObjectId,
} from '@/utils/alertActions';
import {
  alertResolveDueAt,
  alertSlaState,
  formatSlaBadgeLabel,
} from '@/utils/sla';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t, locale } = useI18n();
const router = useRouter();
const ws = useWebSocket();
const alerts = useAlertsStore();
const auth = useAuthStore();
const areas = useAreasStore();
const investigation = useInvestigationStore();
const tasksUi = useTasksUiStore();

const filterStatus = ref('');
const locatingId = ref('');
const nearId = ref('');
const taskingId = ref('');
const pinningId = ref('');
const investigatingId = ref('');
const actionMsg = reactive<Record<string, string>>({});

function fmt(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function statusText(status: string) {
  void locale.value;
  const map: Record<string, string> = {
    new: t('alertsFeed.new'),
    ack: t('alertsFeed.ack'),
    resolved: t('alertsFeed.resolved'),
  };
  return map[status] || status;
}

function slaLabel(a: Alert) {
  void locale.value;
  return formatSlaBadgeLabel(alertSlaState(a), alertResolveDueAt(a), t);
}

async function locate(a: Alert) {
  locatingId.value = a.id;
  actionMsg[a.id] = '';
  try {
    const r = await locateAlert(a, { areas: areas.areas });
    actionMsg[a.id] = r.objectId || r.flew ? t('alertsFeed.locateOk') : t('alertsFeed.locateFail');
  } catch (err: any) {
    actionMsg[a.id] = err?.message || t('alertsFeed.locateFail');
  } finally {
    locatingId.value = '';
  }
}

async function near(a: Alert) {
  nearId.value = a.id;
  actionMsg[a.id] = '';
  try {
    const ok = await openAlertNear(a, { areas: areas.areas });
    actionMsg[a.id] = ok ? t('alertsFeed.nearOk') : t('alertsFeed.nearFail');
  } catch (err: any) {
    actionMsg[a.id] = err?.message || t('alertsFeed.nearFail');
  } finally {
    nearId.value = '';
  }
}

async function createTask(a: Alert) {
  taskingId.value = a.id;
  actionMsg[a.id] = '';
  try {
    const res = await createTaskFromAlert(a.id, {
      assignee: auth.user?.id || undefined,
    });
    actionMsg[a.id] = `${t('alertsFeed.taskOk')} ${res.data.data.id.slice(0, 8)}…`;
    tasksUi.openPanel(res.data.data.id);
    void tasksUi.refresh();
  } catch (err: any) {
    actionMsg[a.id] = err?.response?.data?.message || err?.message || t('alertsFeed.taskFail');
  } finally {
    taskingId.value = '';
  }
}

async function investigate(a: Alert) {
  investigatingId.value = a.id;
  actionMsg[a.id] = '';
  try {
    const data = await investigation.investigateFromAlert(a.id, {
      assignee: auth.user?.id || undefined,
      userId: auth.user?.id || undefined,
      ack: true,
    });
    if (!data) {
      actionMsg[a.id] = investigation.error || t('alertsFeed.investigateFail');
      return;
    }
    const base = data.reused
      ? t('alertsFeed.investigateReused')
      : t('alertsFeed.investigateOk');
    actionMsg[a.id] = base
      .replace('{case}', data.investigation.title)
      .replace('{task}', data.task.id.slice(0, 8));
    if (data.acked) void alerts.fetch(filterStatus.value);
    tasksUi.openPanel(data.task.id);
    void tasksUi.refresh();
    await locateAlert(a, { areas: areas.areas });
  } catch (err: any) {
    actionMsg[a.id] =
      err?.response?.data?.message || err?.message || t('alertsFeed.investigateFail');
  } finally {
    investigatingId.value = '';
  }
}

async function pinAlert(a: Alert) {
  pinningId.value = a.id;
  actionMsg[a.id] = '';
  try {
    const objectId = await resolveAlertObjectId(a, areas.areas);
    if (!objectId) {
      actionMsg[a.id] = t('alertsFeed.pinNoObject');
      return;
    }
    const ok = await investigation.pin(objectId, a.rule_name || a.description);
    actionMsg[a.id] = ok ? t('alertsFeed.pinOk') : investigation.error || t('alertsFeed.pinFail');
  } catch (err: any) {
    actionMsg[a.id] = err?.message || t('alertsFeed.pinFail');
  } finally {
    pinningId.value = '';
  }
}

function goRules() {
  void router.push('/alerts');
}

async function refresh() {
  await alerts.fetch(filterStatus.value);
}

watch(
  () => props.open,
  async (on) => {
    if (!on) {
      ws.disconnect();
      return;
    }
    ws.connect();
    await Promise.all([refresh(), areas.fetchAreas()]);
  },
  { immediate: true }
);

watch(
  () => ws.lastMessage.value,
  (msg) => {
    if (!props.open) return;
    if (msg?.type === 'alert:new') {
      alerts.addAlert(msg.payload as Alert);
    }
  }
);

onUnmounted(() => {
  ws.disconnect();
});
</script>

<style scoped>
.alerts-panel {
  position: absolute;
  top: 58px;
  right: 16px;
  z-index: 28;
  width: min(360px, calc(100vw - 48px));
  max-height: min(640px, calc(100vh - 96px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  color: #e8e2d2;
}

.ap-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: #0c0e12;
  cursor: grab;
}

.ap-title {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #5c5863;
}

.pulse.on {
  background: #5a9e6f;
  box-shadow: 0 0 8px rgba(90, 158, 111, 0.5);
}

.ap-right {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.link {
  font-size: 10px;
  letter-spacing: 0.08em;
}

.online {
  color: var(--gotham-success);
}
.offline {
  color: var(--gotham-danger);
}

.close {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: #8b8790;
  cursor: pointer;
}

.close:hover {
  color: var(--gotham-accent);
}

.ap-toolbar {
  display: flex;
  gap: 0.35rem;
  padding: 0.5rem 0.65rem 0.35rem;
}

.ap-toolbar select {
  flex: 1;
  min-width: 0;
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  padding: 0.25rem 0.4rem;
  cursor: pointer;
  white-space: nowrap;
}

.ghost:hover:not(:disabled) {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.4);
}

.ghost.rules {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.35);
}

.ap-meta {
  display: flex;
  justify-content: space-between;
  padding: 0 0.7rem 0.35rem;
  font-size: 10px;
  color: #6a707a;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.ap-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0 0.45rem 0.45rem;
}

.hint {
  padding: 0.75rem 0.35rem;
  font-size: 11px;
  color: #6a707a;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.card {
  padding: 0.5rem 0.55rem;
  border: 1px solid var(--gotham-border);
  border-left: 2px solid var(--gotham-accent);
  background: rgba(255, 255, 255, 0.02);
}

.sev-5 {
  border-left-color: var(--gotham-danger);
}
.sev-4 {
  border-left-color: #c48a4a;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.row strong {
  font-size: 12px;
  font-weight: 600;
}

.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.25rem 0 0.15rem;
}

.sev {
  font-size: 10px;
  color: #c4a35a;
}

.sla {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.02em;
  padding: 0.12rem 0.4rem;
  border: 1px solid rgba(0, 255, 157, 0.45);
  background: rgba(0, 255, 157, 0.08);
  color: #00ff9d;
}

.sla.ok {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.45);
  background: rgba(0, 255, 157, 0.08);
}

.sla.soon {
  color: #e8c84a;
  border-color: rgba(232, 200, 74, 0.55);
  background: rgba(232, 200, 74, 0.1);
}

.sla.overdue {
  color: #e07a5f;
  border-color: rgba(224, 122, 95, 0.55);
  background: rgba(224, 122, 95, 0.12);
}

.sla.acked {
  color: #5ec8c8;
  border-color: rgba(94, 200, 200, 0.5);
  background: rgba(94, 200, 200, 0.1);
}

.status {
  font-size: 10px;
  letter-spacing: 0.05em;
  padding: 0.05rem 0.3rem;
  border: 1px solid var(--gotham-border);
}

.status.new {
  color: var(--gotham-danger);
  border-color: rgba(196, 92, 74, 0.5);
}
.status.ack {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.45);
}
.status.resolved {
  color: var(--gotham-success);
  border-color: rgba(90, 158, 111, 0.45);
}

.desc {
  margin: 0.3rem 0;
  font-size: 11px;
  color: var(--gotham-text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

time {
  font-size: 10px;
  color: var(--gotham-text-dim);
}

.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.4rem;
}

.acts button {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--gotham-text-muted);
  font-size: 10px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  padding: 0.22rem 0.4rem;
  cursor: pointer;
}

.acts button.investigate {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.45);
  background: rgba(0, 255, 157, 0.08);
}

.acts button.locate,
.acts button.near,
.acts button.pin {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.45);
}

.acts button:hover:not(:disabled) {
  color: #e8e2d2;
  border-color: rgba(212, 160, 23, 0.4);
}

.action-msg {
  margin: 0.35rem 0 0;
  font-size: 10px;
  color: var(--gotham-accent);
}

.ap-foot {
  padding: 0.4rem 0.7rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
  font-size: 10px;
  color: #6a707a;
}
</style>
