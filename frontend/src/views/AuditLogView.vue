<template>
  <div class="audit-page">
    <header class="head">
      <div>
        <p class="gotham-label">{{ t('audit.eyebrow') }}</p>
        <h1>{{ t('audit.title') }}</h1>
        <p class="sub">{{ t('audit.subtitle') }}</p>
      </div>
      <div class="tools">
        <select v-model="actionFilter" class="filter">
          <option value="">{{ t('audit.allActions') }}</option>
          <option v-for="a in actionOptions" :key="a" :value="a">{{ a }}</option>
        </select>
        <button type="button" class="ghost" :disabled="loading" @click="load">
          {{ loading ? t('audit.loading') : t('audit.refresh') }}
        </button>
      </div>
    </header>

    <p v-if="error" class="err">{{ error }}</p>
    <p v-else-if="!loading && !rows.length" class="muted">{{ t('audit.empty') }}</p>

    <ul v-else class="list">
      <li v-for="row in rows" :key="row.id" :class="{ fail: !row.success }">
        <div class="row-top">
          <time class="gotham-mono">{{ fmt(row.createdAt) }}</time>
          <span class="action gotham-mono">{{ row.action }}</span>
          <span class="actor">{{ row.actorUsername || '—' }}</span>
          <span v-if="!row.success" class="badge">FAIL</span>
        </div>
        <div class="summary">{{ row.summary || '—' }}</div>
        <div class="meta gotham-mono">
          <span v-if="row.entityType">{{ row.entityType }}:{{ shortId(row.entityId) }}</span>
          <span v-if="row.investigationId">inv:{{ shortId(row.investigationId) }}</span>
          <span v-if="row.ip">ip:{{ row.ip }}</span>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { listAudit, type AuditEntry } from '@/api/audit';
import { useI18n } from '@/composables/useI18n';

const { t, locale } = useI18n();
const rows = ref<AuditEntry[]>([]);
const loading = ref(false);
const error = ref('');
const actionFilter = ref('');

const actionOptions = [
  'auth.login',
  'auth.register',
  'investigation.create',
  'investigation.share',
  'investigation.unshare',
  'investigation.pin',
  'investigation.unpin',
  'investigation.from_alert',
  'investigation.delete',
  'investigation.update',
  'alert.ack',
  'alert.resolve',
  'alert_rule.create',
  'alert_rule.update',
  'alert_rule.delete',
  'object.merge',
  'object.same_as',
  'object.dedup_dismiss',
  'duty.handoff',
  'coa.generate',
  'coa.select',
  'coa.assign',
  'coa.result',
  'watchlist.add',
  'watchlist.remove',
  'watchlist.mute',
  'watchlist.unmute',
  'watchlist.notify_channels',
];

function shortId(id: string | null) {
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

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const res = await listAudit({
      limit: 100,
      action: actionFilter.value || undefined,
    });
    rows.value = res.data?.data || [];
  } catch (e: any) {
    rows.value = [];
    error.value = e?.response?.data?.message || e?.message || t('audit.loadFail');
  } finally {
    loading.value = false;
  }
}

watch(actionFilter, () => {
  void load();
});

onMounted(() => {
  void load();
});
</script>

<style scoped>
.audit-page {
  padding: 1.25rem 1.5rem 2rem;
  max-width: 960px;
}

.head {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: flex-start;
  margin-bottom: 1rem;
}

h1 {
  margin: 0.2rem 0 0;
  font-size: 1.35rem;
  font-weight: 600;
}

.sub {
  margin: 0.35rem 0 0;
  color: var(--gotham-text-muted);
  font-size: 12px;
}

.tools {
  display: flex;
  gap: 0.45rem;
  align-items: center;
}

.filter,
.ghost {
  font-size: 11px;
}

.ghost {
  border: 1px solid var(--gotham-border);
  background: transparent;
  color: var(--gotham-text-muted);
  padding: 0.35rem 0.6rem;
  cursor: pointer;
}

.ghost:hover:not(:disabled) {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.4);
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid var(--gotham-border);
}

.list li {
  padding: 0.65rem 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  background: #0e1116;
}

.list li:last-child {
  border-bottom: none;
}

.list li.fail {
  border-left: 2px solid #e07a5f;
}

.row-top {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  align-items: center;
  font-size: 11px;
}

.action {
  color: var(--gotham-accent);
}

.actor {
  color: #e8e8e8;
}

.badge {
  font-size: 9px;
  font-weight: 700;
  color: #e07a5f;
  border: 1px solid rgba(224, 122, 95, 0.5);
  padding: 0.05rem 0.3rem;
}

.summary {
  margin-top: 0.3rem;
  font-size: 13px;
  color: #d5d8de;
}

.meta {
  margin-top: 0.25rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  font-size: 10px;
  color: #6a707a;
}

.muted,
.err {
  font-size: 12px;
}

.err {
  color: #e07a5f;
}

.muted {
  color: var(--gotham-text-muted);
}
</style>
