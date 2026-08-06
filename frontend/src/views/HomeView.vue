<template>
  <WorkspacePage :eyebrow="t('home.platform')" :title="t('home.title')">
    <template #actions>
      <button type="button" class="primary go" @click="router.push('/globe')">
        {{ t('home.enter') }}
      </button>
    </template>

    <div class="brief">
      <p class="lede">{{ t('home.lede') }}</p>

      <div class="kpi-row">
        <button type="button" class="kpi" @click="router.push({ path: '/globe', query: { alerts: '1' } })">
          <span class="kpi-val gotham-mono">{{ kpi.alerts }}</span>
          <span class="kpi-label">{{ t('home.kpi.alerts') }}</span>
        </button>
        <button type="button" class="kpi" @click="router.push({ path: '/globe', query: { tasks: '1' } })">
          <span class="kpi-val gotham-mono">{{ kpi.tasks }}</span>
          <span class="kpi-label">{{ t('home.kpi.tasks') }}</span>
        </button>
        <button type="button" class="kpi" @click="goCase">
          <span class="kpi-val gotham-mono">{{ kpi.pins }}</span>
          <span class="kpi-label">{{ t('home.kpi.investigation') }}</span>
        </button>
        <button type="button" class="kpi" @click="router.push('/globe')">
          <span class="kpi-val gotham-mono">{{ kpi.objects }}</span>
          <span class="kpi-label">{{ t('home.kpi.objects') }}</span>
        </button>
      </div>

      <div class="grid-2">
        <section class="panel">
          <header class="panel-head">
            <span class="gotham-label">{{ t('home.quick') }}</span>
          </header>
          <div class="quick">
            <button type="button" @click="router.push('/globe')">{{ t('home.openGlobe') }}</button>
            <button type="button" @click="router.push({ path: '/globe', query: { alerts: '1' } })">
              {{ t('home.openAlerts') }}
            </button>
            <button type="button" @click="router.push('/graph')">{{ t('home.openGraph') }}</button>
            <button type="button" @click="goCase">{{ t('home.openCase') }}</button>
            <button type="button" @click="exportBrief">{{ t('home.exportBrief') }}</button>
          </div>
          <div class="session gotham-mono">
            <span class="gotham-label">{{ t('home.session') }}</span>
            <p>
              {{ auth.user?.displayName || auth.user?.username || '—' }}
              · {{ auth.user?.roles?.join(', ') || '—' }}
            </p>
          </div>
        </section>

        <section class="panel grow">
          <header class="panel-head">
            <span class="gotham-label">{{ t('home.recentAlerts') }}</span>
            <button type="button" class="ghost" @click="refresh">↻</button>
          </header>
          <div v-if="loading" class="muted">…</div>
          <div v-else-if="!recentAlerts.length" class="muted">{{ t('home.noAlerts') }}</div>
          <ul v-else class="alert-list">
            <li v-for="a in recentAlerts" :key="a.id">
              <button
                type="button"
                class="alert-row"
                @click="router.push({ path: '/globe', query: { alerts: '1' } })"
              >
                <span class="sev" :class="'s' + a.severity">L{{ a.severity }}</span>
                <span class="aname">{{ a.rule_name }}</span>
                <span class="astatus" :class="a.status">{{ a.status }}</span>
                <span class="atime gotham-mono">{{ fmt(a.created_at) }}</span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </WorkspacePage>

  <BriefingExportDialog :open="briefOpen" @close="briefOpen = false" />
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useAlertsStore } from '@/stores/alerts';
import { useInvestigationStore } from '@/stores/investigation';
import { listTasks } from '@/api/tasks';
import { searchObjects } from '@/api/objects';
import { useI18n } from '@/composables/useI18n';
import WorkspacePage from '@/components/WorkspacePage.vue';
import BriefingExportDialog from '@/components/BriefingExportDialog.vue';

const { t } = useI18n();
const router = useRouter();
const auth = useAuthStore();
const alertsStore = useAlertsStore();
const investigation = useInvestigationStore();

const loading = ref(false);
const briefOpen = ref(false);
const openTasks = ref(0);
const objectCount = ref(0);

const kpi = computed(() => ({
  alerts: alertsStore.alerts.filter((a) => a.status === 'new' || a.status === 'ack').length,
  tasks: openTasks.value,
  pins: investigation.count,
  objects: objectCount.value,
}));

const recentAlerts = computed(() => alertsStore.alerts.slice(0, 12));

function fmt(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

async function refresh() {
  loading.value = true;
  try {
    await Promise.all([
      alertsStore.fetch(),
      investigation.ensureActive().then(() => investigation.refresh()),
      listTasks({ limit: 50 })
        .then((res) => {
          const rows = res.data?.data || [];
          openTasks.value = rows.filter((t) => t.status === 'open' || t.status === 'in_progress').length;
        })
        .catch(() => {
          openTasks.value = 0;
        }),
      searchObjects({ limit: 1 })
        .then((res) => {
          const facets = res.data?.facets?.types || [];
          objectCount.value = facets.reduce((s, f) => s + (f.count || 0), 0);
        })
        .catch(() => {
          objectCount.value = 0;
        }),
    ]);
  } finally {
    loading.value = false;
  }
}

function goCase() {
  void investigation.ensureActive();
  investigation.open = true;
  router.push({ path: '/globe', query: { case: '1' } });
}

async function exportBrief() {
  await investigation.ensureActive();
  await investigation.refresh();
  briefOpen.value = true;
}

onMounted(() => {
  void refresh();
});
</script>

<style scoped>
.brief {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  height: 100%;
  min-height: 0;
}

.lede {
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--gotham-text-muted);
}

.go {
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 0.35rem 0.7rem;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.45rem;
  flex-shrink: 0;
}

@media (max-width: 900px) {
  .kpi-row {
    grid-template-columns: repeat(2, 1fr);
  }
}

.kpi {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.2rem;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--gotham-border);
  background: #0c0e12;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.kpi:hover {
  border-color: rgba(212, 160, 23, 0.45);
}

.kpi-val {
  font-size: 1.35rem;
  font-weight: 600;
  color: var(--gotham-accent);
  letter-spacing: 0.04em;
}

.kpi-label {
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gotham-text-muted);
}

.grid-2 {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(220px, 320px) 1fr;
  gap: 0.55rem;
}

@media (max-width: 900px) {
  .grid-2 {
    grid-template-columns: 1fr;
  }
}

.panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--gotham-border);
  background: #0c0e12;
  overflow: hidden;
}

.panel.grow {
  min-height: 200px;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.45rem 0.6rem;
  border-bottom: 1px solid var(--gotham-border);
  background: #0a0c10;
}

.quick {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.55rem;
}

.quick button {
  text-align: left;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.45rem 0.55rem;
}

.session {
  margin-top: auto;
  padding: 0.55rem 0.65rem;
  border-top: 1px solid var(--gotham-border);
  font-size: 11px;
  color: var(--gotham-text-muted);
}

.session p {
  margin: 0.25rem 0 0;
  color: var(--gotham-text);
}

.ghost {
  border: none;
  background: transparent;
  color: var(--gotham-text-muted);
  padding: 0.15rem 0.35rem;
}

.muted {
  padding: 0.75rem;
  font-size: 12px;
  color: var(--gotham-text-muted);
}

.alert-list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: auto;
  flex: 1;
  min-height: 0;
}

.alert-row {
  width: 100%;
  display: grid;
  grid-template-columns: 36px 1fr auto auto;
  gap: 0.45rem;
  align-items: center;
  padding: 0.4rem 0.55rem;
  border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  font-size: 12px;
}

.alert-row:hover {
  background: rgba(212, 160, 23, 0.06);
}

.sev {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--gotham-accent);
}

.aname {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.astatus {
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--gotham-text-muted);
}

.astatus.new {
  color: #c45c4a;
}

.astatus.resolved {
  color: var(--gotham-success);
}

.atime {
  font-size: 10px;
  color: var(--gotham-text-dim);
}
</style>
