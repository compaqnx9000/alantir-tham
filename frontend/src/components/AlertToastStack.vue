<template>
  <div class="toast-stack" aria-live="polite">
    <div
      v-for="item in items"
      :key="item.id"
      class="toast"
      :class="'sev-' + item.severity"
    >
      <div class="toast-main">
        <div class="toast-top">
          <span class="gotham-label">{{ t('alertToast.label') }}</span>
          <span class="sev gotham-mono">L{{ item.severity }}</span>
        </div>
        <strong>{{ item.rule_name || t('alertToast.unnamed') }}</strong>
        <span
          v-if="toastSla(item)"
          class="sla-chip"
          :class="alertSlaState(item)"
        >{{ toastSla(item) }}</span>
        <p class="desc">{{ item.description }}</p>
        <time class="gotham-mono">{{ fmt(item.created_at) }}</time>
      </div>
      <div class="toast-actions">
        <button
          type="button"
          class="act investigate"
          :disabled="investigatingId === item.id"
          @click="investigate(item)"
        >
          {{ investigatingId === item.id ? '…' : t('alertsFeed.investigate') }}
        </button>
        <button
          v-if="canLocateAlert(item)"
          type="button"
          class="act locate"
          :disabled="busyId === item.id"
          @click="locate(item)"
        >
          {{ t('alertToast.locate') }}
        </button>
        <button
          v-if="canNearAlert(item)"
          type="button"
          class="act near"
          :disabled="busyId === item.id"
          @click="near(item)"
        >
          {{ t('alertsFeed.near') }}
        </button>
        <button type="button" class="act" @click="ack(item)">{{ t('alertToast.ack') }}</button>
        <button type="button" class="act" :disabled="taskingId === item.id" @click="makeTask(item)">
          {{ taskingId === item.id ? '…' : t('alertsFeed.task') }}
        </button>
        <button type="button" class="act dismiss" @click="dismiss(item.id)">✕</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import { useWebSocket } from '@/composables/useWebSocket';
import { useAlertsStore } from '@/stores/alerts';
import { useAuthStore } from '@/stores/auth';
import { useAreasStore } from '@/stores/areas';
import { useInvestigationStore } from '@/stores/investigation';
import { useTasksUiStore } from '@/stores/tasksUi';
import { useMissionClockStore } from '@/stores/missionClock';
import { createTaskFromAlert } from '@/api/tasks';
import type { Alert } from '@/types/alert';
import {
  canLocateAlert,
  canNearAlert,
  locateAlert,
  openAlertNear,
} from '@/utils/alertActions';
import { alertSlaState, alertResolveDueAt, formatSlaBadgeLabel } from '@/utils/sla';

const MAX = 4;
const AUTO_MS = 28000;

const { t, locale } = useI18n();
const router = useRouter();
const ws = useWebSocket();
const alerts = useAlertsStore();
const auth = useAuthStore();
const areas = useAreasStore();
const investigation = useInvestigationStore();
const tasksUi = useTasksUiStore();
const mission = useMissionClockStore();

const items = ref<Alert[]>([]);
const taskingId = ref('');
const investigatingId = ref('');
const busyId = ref('');
const timers = new Map<string, number>();

function fmt(iso: string) {
  try {
    return new Date(iso).toISOString().replace('T', ' ').slice(11, 19) + 'Z';
  } catch {
    return iso;
  }
}

function toastSla(a: Alert) {
  void locale.value;
  return formatSlaBadgeLabel(alertSlaState(a), alertResolveDueAt(a), t);
}

function ensureGlobe() {
  if (router.currentRoute.value.path !== '/globe') {
    void router.push({ name: 'Globe' });
  }
}

function clearTimer(id: string) {
  const tmr = timers.get(id);
  if (tmr != null) {
    window.clearTimeout(tmr);
    timers.delete(id);
  }
}

function dismiss(id: string) {
  clearTimer(id);
  items.value = items.value.filter((x) => x.id !== id);
}

function push(alert: Alert) {
  if (!alert?.id) return;
  if (mission.isScrubbing) return;
  dismiss(alert.id);
  items.value.unshift(alert);
  if (items.value.length > MAX) {
    const dropped = items.value.slice(MAX);
    items.value = items.value.slice(0, MAX);
    for (const d of dropped) clearTimer(d.id);
  }
  timers.set(
    alert.id,
    window.setTimeout(() => dismiss(alert.id), AUTO_MS)
  );
}

async function locate(a: Alert) {
  busyId.value = a.id;
  try {
    await locateAlert(a, { areas: areas.areas, ensureGlobe });
    dismiss(a.id);
  } finally {
    busyId.value = '';
  }
}

async function near(a: Alert) {
  busyId.value = a.id;
  try {
    await openAlertNear(a, { areas: areas.areas, ensureGlobe });
    dismiss(a.id);
  } finally {
    busyId.value = '';
  }
}

async function ack(a: Alert) {
  try {
    await alerts.ack(a.id, auth.user?.id || '');
  } catch {
    // keep toast; user can dismiss
  }
  dismiss(a.id);
}

async function makeTask(a: Alert) {
  taskingId.value = a.id;
  try {
    const res = await createTaskFromAlert(a.id, { assignee: auth.user?.id || undefined });
    tasksUi.openPanel(res.data?.data?.id);
    void tasksUi.refresh();
    dismiss(a.id);
  } catch {
    // leave toast for retry
  } finally {
    taskingId.value = '';
  }
}

async function investigate(a: Alert) {
  investigatingId.value = a.id;
  try {
    const data = await investigation.investigateFromAlert(a.id, {
      assignee: auth.user?.id || undefined,
      userId: auth.user?.id || undefined,
      ack: true,
    });
    if (data) {
      tasksUi.openPanel(data.task.id);
      void tasksUi.refresh();
      await locateAlert(a, { areas: areas.areas, ensureGlobe });
      dismiss(a.id);
    }
  } catch {
    // leave toast for retry
  } finally {
    investigatingId.value = '';
  }
}

watch(
  () => ws.lastMessage.value,
  (msg) => {
    if (msg?.type === 'alert:new' && msg.payload) {
      const a = msg.payload as Alert;
      alerts.addAlert(a);
      push(a);
    }
  }
);

watch(
  () => mission.mode,
  (mode) => {
    if (mode === 'scrub') {
      for (const id of [...items.value.map((x) => x.id)]) dismiss(id);
    }
  }
);

onMounted(() => {
  ws.connect();
  if (!areas.areas.length) void areas.fetchAreas();
});

onUnmounted(() => {
  for (const id of timers.keys()) clearTimer(id);
  ws.disconnect();
});
</script>

<style scoped>
.toast-stack {
  position: absolute;
  right: 16px;
  bottom: 28px;
  z-index: 50;
  display: flex;
  flex-direction: column-reverse;
  gap: 0.45rem;
  width: min(340px, calc(100vw - 32px));
  pointer-events: none;
}

.toast {
  pointer-events: auto;
  display: flex;
  gap: 0.55rem;
  padding: 0.65rem 0.7rem;
  background: rgba(12, 14, 18, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-left: 2px solid var(--gotham-accent);
  border-radius: 4px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  color: #e8e2d2;
}

.sev-5 {
  border-left-color: var(--gotham-danger);
}
.sev-4 {
  border-left-color: #c48a4a;
}
.sev-3 {
  border-left-color: var(--gotham-accent);
}
.sev-2,
.sev-1 {
  border-left-color: var(--gotham-success);
}

.toast-main {
  flex: 1;
  min-width: 0;
}

.toast-top {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.2rem;
}

.sev {
  font-size: 10px;
  color: var(--gotham-accent);
}

.toast-main strong {
  display: block;
  font-size: 13px;
  font-weight: 600;
}

.sla-chip {
  display: inline-block;
  margin-top: 0.2rem;
  font-size: 10px;
  padding: 0.08rem 0.3rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #8b8790;
}

.sla-chip.ok { color: #00ff9d; border-color: rgba(0, 255, 157, 0.35); }
.sla-chip.soon { color: #e8c84a; border-color: rgba(232, 200, 74, 0.4); }
.sla-chip.overdue { color: #e07a5f; border-color: rgba(224, 122, 95, 0.45); }
.sla-chip.acked { color: #5ec8c8; border-color: rgba(94, 200, 200, 0.35); }

.desc {
  margin: 0.25rem 0;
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

.toast-actions {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex-shrink: 0;
}

.act {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--gotham-text-muted);
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.25rem 0.4rem;
  cursor: pointer;
}

.act.investigate {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.45);
  background: rgba(0, 255, 157, 0.08);
}

.act.locate,
.act.near {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.45);
}

.act:hover {
  color: #e8e2d2;
  border-color: rgba(212, 160, 23, 0.4);
}

.act.dismiss {
  border: none;
  color: #6a707a;
  padding: 0.1rem;
}
</style>
