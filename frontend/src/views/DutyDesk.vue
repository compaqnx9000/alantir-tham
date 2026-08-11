<template>
  <div class="duty-page">
    <header class="head">
      <div>
        <p class="gotham-label">{{ t('duty.eyebrow') }}</p>
        <h1>{{ t('duty.title') }}</h1>
        <p class="sub">{{ t('duty.subtitle') }}</p>
      </div>
      <div class="tools">
        <select v-model="filter" class="filter">
          <option value="open">{{ t('duty.filterOpen') }}</option>
          <option value="mine">{{ t('duty.filterMine') }}</option>
          <option value="unclaimed">{{ t('duty.filterUnclaimed') }}</option>
          <option value="all">{{ t('duty.filterAll') }}</option>
        </select>
        <button type="button" class="ghost" :disabled="loading" @click="load">
          {{ loading ? t('duty.loading') : t('duty.refresh') }}
        </button>
      </div>
    </header>

    <section class="handoff card">
      <div class="sec-label">{{ t('duty.handoff') }}</div>
      <textarea
        v-model="handoffDraft"
        rows="3"
        class="handoff-input"
        :placeholder="t('duty.handoffPh')"
      />
      <div class="handoff-acts">
        <button type="button" class="accent" :disabled="handoffBusy || !handoffDraft.trim()" @click="submitHandoff">
          {{ handoffBusy ? '…' : t('duty.handoffSubmit') }}
        </button>
        <span v-if="handoffMsg" class="msg" :class="{ err: handoffErr }">{{ handoffMsg }}</span>
      </div>
      <ul v-if="handoffs.length" class="handoff-list">
        <li v-for="h in handoffs.slice(0, 8)" :key="h.id">
          <div class="h-top gotham-mono">
            <span>{{ h.authorUsername || '—' }}</span>
            <time>{{ fmt(h.createdAt) }}</time>
          </div>
          <p>{{ h.body }}</p>
        </li>
      </ul>
    </section>

    <p v-if="error" class="err">{{ error }}</p>
    <p v-else-if="!loading && !visibleAlerts.length" class="muted">{{ t('duty.empty') }}</p>

    <ul v-else class="queue">
      <li
        v-for="a in visibleAlerts"
        :key="a.id"
        class="q-row"
        :class="['sev-' + a.severity, 'sla-' + slaOf(a)]"
      >
        <div class="q-top">
          <span class="sev gotham-mono">L{{ a.severity }}</span>
          <span class="sla gotham-mono">{{ slaLabel(a) }}</span>
          <span class="st gotham-mono">{{ statusLabel(a.status) }}</span>
          <time class="gotham-mono">{{ fmt(a.created_at) }}</time>
        </div>
        <div class="q-title">{{ a.rule_name || t('alertToast.unnamed') }}</div>
        <p v-if="a.description" class="q-desc">{{ a.description }}</p>
        <div class="q-meta gotham-mono">
          <span v-if="a.acked_by">{{ t('duty.claimedBy') }} {{ shortId(a.acked_by) }}</span>
          <span v-if="dueLabel(a)">{{ t('duty.due') }} {{ dueLabel(a) }}</span>
        </div>
        <div class="q-acts">
          <button type="button" class="ghost tiny" :disabled="busyId === a.id" @click="locate(a)">
            {{ t('duty.locate') }}
          </button>
          <button
            type="button"
            class="ghost tiny accent"
            :disabled="busyId === a.id || a.status !== 'new'"
            @click="claim(a)"
          >
            {{ t('duty.claim') }}
          </button>
          <button type="button" class="ghost tiny warn" :disabled="busyId === a.id" @click="escalate(a)">
            {{ t('duty.escalate') }}
          </button>
          <button
            type="button"
            class="ghost tiny"
            :disabled="busyId === a.id || a.status === 'resolved'"
            @click="resolve(a)"
          >
            {{ t('alertsFeed.resolve') }}
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import { useAuthStore } from '@/stores/auth';
import { useAreasStore } from '@/stores/areas';
import { ackAlert, getAlerts, resolveAlert } from '@/api/alerts';
import { createTaskFromAlert, updateTask } from '@/api/tasks';
import { createDutyHandoff, listDutyHandoffs, type DutyHandoff } from '@/api/duty';
import type { Alert } from '@/types/alert';
import { alertResolveDueAt, alertSlaState, formatSlaBadgeLabel } from '@/utils/sla';
import { locateAlert } from '@/utils/alertActions';

const { t, locale } = useI18n();
const auth = useAuthStore();
const areas = useAreasStore();
const router = useRouter();

const alerts = ref<Alert[]>([]);
const handoffs = ref<DutyHandoff[]>([]);
const loading = ref(false);
const error = ref('');
const filter = ref<'open' | 'mine' | 'unclaimed' | 'all'>('open');
const busyId = ref('');
const handoffDraft = ref('');
const handoffBusy = ref(false);
const handoffMsg = ref('');
const handoffErr = ref(false);

function shortId(id: string | null | undefined) {
  return id ? id.slice(0, 8) : '—';
}

function fmt(iso: string) {
  void locale.value;
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function statusLabel(status: string) {
  if (status === 'new') return t('alertsFeed.new');
  if (status === 'ack') return t('alertsFeed.ack');
  if (status === 'resolved') return t('alertsFeed.resolved');
  return status;
}

function slaOf(a: Alert) {
  return alertSlaState(a);
}

function slaLabel(a: Alert) {
  return formatSlaBadgeLabel(slaOf(a), alertResolveDueAt(a), t);
}

function dueLabel(a: Alert) {
  const due = alertResolveDueAt(a);
  if (!due) return '';
  return due.toISOString().replace('T', ' ').slice(0, 16) + 'Z';
}

const visibleAlerts = computed(() => {
  let rows = [...alerts.value];
  const uid = auth.user?.id;
  if (filter.value === 'open') rows = rows.filter((a) => a.status === 'new' || a.status === 'ack');
  else if (filter.value === 'mine') rows = rows.filter((a) => a.acked_by && uid && a.acked_by === uid);
  else if (filter.value === 'unclaimed') rows = rows.filter((a) => a.status === 'new');
  rows.sort((a, b) => {
    const da = alertResolveDueAt(a)?.getTime() ?? Number.POSITIVE_INFINITY;
    const db = alertResolveDueAt(b)?.getTime() ?? Number.POSITIVE_INFINITY;
    if (da !== db) return da - db;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  return rows;
});

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [aRes, hRes] = await Promise.all([
      getAlerts(),
      listDutyHandoffs(20).catch(() => ({ data: { data: [] as DutyHandoff[] } })),
    ]);
    alerts.value = Array.isArray(aRes.data) ? aRes.data : [];
    handoffs.value = hRes.data?.data || [];
  } catch (e: any) {
    error.value = e?.response?.data?.message || e?.message || t('duty.loadFail');
    alerts.value = [];
  } finally {
    loading.value = false;
  }
}

async function submitHandoff() {
  const body = handoffDraft.value.trim();
  if (!body || handoffBusy.value) return;
  handoffBusy.value = true;
  handoffMsg.value = '';
  handoffErr.value = false;
  try {
    const res = await createDutyHandoff(body);
    if (res.data?.data) handoffs.value = [res.data.data, ...handoffs.value];
    handoffDraft.value = '';
    handoffMsg.value = t('duty.handoffOk');
  } catch (e: any) {
    handoffErr.value = true;
    handoffMsg.value = e?.response?.data?.message || e?.message || t('duty.handoffFail');
  } finally {
    handoffBusy.value = false;
  }
}

async function locate(a: Alert) {
  busyId.value = a.id;
  try {
    await areas.ensureLoaded();
    await locateAlert(a, {
      areas: areas.areas || [],
      ensureGlobe: () => {
        void router.push({ path: '/globe' });
      },
    });
  } finally {
    busyId.value = '';
  }
}

async function claim(a: Alert) {
  if (a.status !== 'new' || busyId.value) return;
  busyId.value = a.id;
  try {
    await ackAlert(a.id);
    await createTaskFromAlert(a.id, {
      assignee: auth.user?.id || undefined,
    });
    await load();
  } catch (e: any) {
    error.value = e?.response?.data?.message || e?.message || t('duty.claimFail');
  } finally {
    busyId.value = '';
  }
}

async function escalate(a: Alert) {
  if (busyId.value) return;
  busyId.value = a.id;
  try {
    if (a.status === 'new') await ackAlert(a.id);
    const res = await createTaskFromAlert(a.id, {
      assignee: auth.user?.id || undefined,
      notes: 'Escalated from duty desk',
    });
    const taskId = res.data?.data?.id;
    if (taskId) {
      try {
        await updateTask(taskId, { priority: 'critical' });
      } catch {
        /* priority optional */
      }
    }
    await load();
  } catch (e: any) {
    error.value = e?.response?.data?.message || e?.message || t('duty.escalateFail');
  } finally {
    busyId.value = '';
  }
}

async function resolve(a: Alert) {
  if (busyId.value) return;
  busyId.value = a.id;
  try {
    await resolveAlert(a.id);
    await load();
  } catch (e: any) {
    error.value = e?.response?.data?.message || e?.message || t('duty.resolveFail');
  } finally {
    busyId.value = '';
  }
}

onMounted(() => {
  void load();
});
</script>

<style scoped>
.duty-page {
  max-width: 920px;
  margin: 0 auto;
  padding: 1.25rem 1.5rem 2.5rem;
  color: var(--gotham-text, #e8e2d2);
}
.head {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: flex-start;
  margin-bottom: 1rem;
}
h1 {
  margin: 0.15rem 0;
  font-size: 1.35rem;
  letter-spacing: 0.04em;
}
.sub {
  margin: 0;
  color: var(--gotham-text-muted, #8b8790);
  font-size: 12px;
}
.tools {
  display: flex;
  gap: 0.4rem;
  align-items: center;
}
.filter,
.ghost,
.accent {
  background: #0a0c10;
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #c5cad3;
  font-size: 11px;
  padding: 0.35rem 0.55rem;
  border-radius: 3px;
  cursor: pointer;
}
.accent {
  border-color: rgba(0, 255, 157, 0.35);
  color: #00ff9d;
}
.card {
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.02);
  padding: 0.75rem;
  margin-bottom: 1rem;
}
.sec-label {
  font-size: 10px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #8b8790;
  margin-bottom: 0.4rem;
}
.handoff-input {
  width: 100%;
  box-sizing: border-box;
  background: #07090c;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #e8e2d2;
  font-size: 12px;
  padding: 0.45rem;
  border-radius: 3px;
  resize: vertical;
}
.handoff-acts {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  margin-top: 0.4rem;
}
.msg {
  font-size: 11px;
  color: #00ff9d;
}
.msg.err {
  color: #c45c4a;
}
.handoff-list {
  list-style: none;
  margin: 0.75rem 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.handoff-list li {
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding-top: 0.4rem;
}
.h-top {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: #6a707a;
}
.handoff-list p {
  margin: 0.2rem 0 0;
  font-size: 12px;
  white-space: pre-wrap;
}
.queue {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.q-row {
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-left: 3px solid #6a8a9e;
  background: rgba(255, 255, 255, 0.02);
  padding: 0.55rem 0.65rem;
}
.q-row.sev-5,
.q-row.sev-4 {
  border-left-color: #c45c4a;
}
.q-row.sla-overdue {
  background: rgba(196, 92, 74, 0.08);
}
.q-row.sla-soon {
  background: rgba(212, 160, 23, 0.06);
}
.q-top {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  font-size: 10px;
  color: #8b8790;
}
.q-title {
  margin-top: 0.25rem;
  font-size: 13px;
  font-weight: 600;
}
.q-desc {
  margin: 0.25rem 0 0;
  font-size: 12px;
  color: #8b8790;
}
.q-meta {
  margin-top: 0.25rem;
  font-size: 10px;
  color: #6a707a;
  display: flex;
  gap: 0.75rem;
}
.q-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.45rem;
}
.ghost.tiny {
  font-size: 10px;
  padding: 0.2rem 0.4rem;
}
.ghost.tiny.accent {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.3);
}
.ghost.tiny.warn {
  color: #d4a017;
  border-color: rgba(212, 160, 23, 0.35);
}
.err,
.muted {
  font-size: 12px;
}
.err {
  color: #c45c4a;
}
.muted {
  color: #6a707a;
}
</style>
