<template>
  <aside
    v-if="open"
    v-draggable-panel
    class="tasks-panel"
    role="dialog"
    :aria-label="t('tasksPanel.panelTitle')"
  >
    <header class="tp-head">
      <span class="gotham-label">{{ t('tasksPanel.panelTitle') }}</span>
      <div class="tp-right">
        <span class="cnt gotham-mono">{{ store.items.length }}</span>
        <button type="button" class="ghost" :disabled="store.loading" @click="store.refresh()">
          {{ t('tasksPanel.refresh') }}
        </button>
        <button type="button" class="close" :title="t('tasksPanel.close')" @click="emit('close')">
          ✕
        </button>
      </div>
    </header>

    <div class="tp-toolbar">
      <button
        type="button"
        class="tab"
        :class="{ active: store.filter === 'open' }"
        @click="setFilter('open')"
      >
        {{ t('tasksPanel.open') }}
      </button>
      <button
        type="button"
        class="tab"
        :class="{ active: store.filter === 'all' }"
        @click="setFilter('all')"
      >
        {{ t('tasksPanel.all') }}
      </button>
    </div>

    <div class="tp-body">
      <div v-if="store.loading && !store.items.length" class="hint">{{ t('tasksPanel.loading') }}</div>
      <div v-else-if="!store.items.length" class="hint">{{ t('tasksPanel.empty') }}</div>
      <ul v-else class="list">
        <li v-for="task in store.items" :key="task.id" class="card">
          <div class="row">
            <strong>{{ task.title }}</strong>
            <span class="status" :class="task.status">{{ statusText(task.status) }}</span>
          </div>
          <div class="badges">
            <span
              v-if="task.priority && task.priority !== 'normal'"
              class="prio"
              :class="task.priority"
            >
              {{ priorityLabel(task.priority) }}
            </span>
            <span
              v-if="task.escalatedAt"
              class="escalated"
              :title="task.escalatedAt"
            >
              {{ t('tasksPanel.escalated') }}
            </span>
            <span
              v-if="slaLabel(task)"
              class="sla"
              :class="slaClass(task)"
              :title="task.dueAt || ''"
            >
              {{ slaLabel(task) }}
            </span>
            <span class="assignee gotham-mono">
              {{ task.assigneeName || t('tasksPanel.unassigned') }}
            </span>
          </div>
          <p class="meta gotham-mono">
            {{ task.objectName || task.alertRuleName || '—' }}
            · {{ fmt(task.createdAt) }}
          </p>

          <div v-if="task.sopProgress?.length" class="sop">
            <button type="button" class="sop-tog" @click="toggleExpand(task.id)">
              {{ t('tasksPanel.sop') }}
              {{ sopDone(task) }}/{{ task.sopProgress.length }}
              {{ expanded[task.id] ? '▾' : '▸' }}
            </button>
            <ul v-if="expanded[task.id]" class="sop-list">
              <li v-for="step in task.sopProgress" :key="step.id">
                <label class="sop-step">
                  <input
                    type="checkbox"
                    :checked="step.done"
                    @change="onSopToggle(task.id, step.id, ($event.target as HTMLInputElement).checked)"
                  />
                  <span :class="{ done: step.done }">{{ step.label }}</span>
                </label>
              </li>
            </ul>
          </div>

          <div class="acts">
            <button
              v-if="task.status === 'open'"
              type="button"
              @click="store.setStatus(task.id, 'in_progress')"
            >
              {{ t('tasksPanel.start') }}
            </button>
            <button
              v-if="task.status === 'open' || task.status === 'in_progress'"
              type="button"
              @click="store.setStatus(task.id, 'done')"
            >
              {{ t('tasksPanel.done') }}
            </button>
            <button
              v-if="task.status !== 'cancelled' && task.status !== 'done'"
              type="button"
              @click="store.setStatus(task.id, 'cancelled')"
            >
              {{ t('tasksPanel.cancel') }}
            </button>
            <button
              v-if="task.objectId"
              type="button"
              class="locate"
              @click="openObject(task)"
            >
              {{ t('tasksPanel.locate') }}
            </button>
            <button
              v-if="task.investigationId"
              type="button"
              class="case"
              @click="openCase(task)"
            >
              {{ t('tasksPanel.openCase') }}
            </button>
          </div>

          <div
            v-if="task.status === 'open' || task.status === 'in_progress'"
            class="assign-row"
          >
            <label class="gotham-mono">{{ t('tasksPanel.assignee') }}</label>
            <select
              :value="task.assignee || ''"
              @change="onAssign(task.id, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">{{ t('tasksPanel.unassigned') }}</option>
              <option v-for="u in assignees" :key="u.id" :value="u.id">
                {{ u.displayName }}
              </option>
            </select>
          </div>
        </li>
      </ul>
    </div>

    <footer class="tp-foot gotham-mono">{{ t('tasksPanel.hint') }}</footer>
  </aside>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { useTasksUiStore } from '@/stores/tasksUi';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useInvestigationStore } from '@/stores/investigation';
import {
  listTaskAssignees,
  toggleTaskSopStep,
  updateTask,
  type Task,
  type TaskAssignee,
} from '@/api/tasks';
import { formatSlaBadgeLabel, taskSlaState } from '@/utils/sla';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t, locale } = useI18n();
const store = useTasksUiStore();
const selectedObject = useSelectedObjectStore();
const investigation = useInvestigationStore();

const expanded = reactive<Record<string, boolean>>({});
const assignees = ref<TaskAssignee[]>([]);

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
    open: t('tasksPanel.statusOpen'),
    in_progress: t('tasksPanel.statusProgress'),
    done: t('tasksPanel.statusDone'),
    cancelled: t('tasksPanel.statusCancelled'),
  };
  return map[status] || status;
}

function slaClass(task: Task) {
  return taskSlaState(task);
}

function slaLabel(task: Task) {
  void locale.value;
  return formatSlaBadgeLabel(taskSlaState(task), task.dueAt, t);
}

function priorityLabel(p: string) {
  void locale.value;
  const key = `tasksPanel.prio.${p}`;
  return t(key, p.toUpperCase());
}

function sopDone(task: Task) {
  return (task.sopProgress || []).filter((s) => s.done).length;
}

function toggleExpand(id: string) {
  expanded[id] = !expanded[id];
}

async function onSopToggle(taskId: string, stepId: string, done: boolean) {
  await toggleTaskSopStep(taskId, stepId, done);
  await store.refresh();
}

async function onAssign(taskId: string, assignee: string) {
  await updateTask(taskId, { assignee: assignee || null });
  await store.refresh();
}

function setFilter(f: 'open' | 'all') {
  store.filter = f;
  void store.refresh();
}

function openObject(task: Task) {
  if (!task.objectId) return;
  selectedObject.openById(task.objectId, { title: task.objectName || task.title });
}

async function openCase(task: Task) {
  if (!task.investigationId) return;
  await investigation.switchTo(task.investigationId);
  investigation.open = true;
}

async function loadAssignees() {
  try {
    const res = await listTaskAssignees();
    assignees.value = res.data?.data || [];
  } catch {
    assignees.value = [];
  }
}

watch(
  () => props.open,
  (on) => {
    if (on) {
      void store.refresh();
      void loadAssignees();
    }
  },
  { immediate: true }
);
</script>

<style scoped>
.tasks-panel {
  position: absolute;
  top: 58px;
  right: 16px;
  z-index: 28;
  width: min(380px, calc(100vw - 48px));
  max-height: min(680px, calc(100vh - 96px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  color: #e8e2d2;
}

.tp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: #0c0e12;
  cursor: grab;
}

.tp-right {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.cnt {
  font-size: 10px;
  color: var(--gotham-accent);
}

.ghost,
.tab {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  padding: 0.22rem 0.4rem;
  cursor: pointer;
}

.ghost:hover,
.tab:hover,
.tab.active {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.4);
}

.close {
  border: none;
  background: transparent;
  color: #8b8790;
  cursor: pointer;
}

.tp-toolbar {
  display: flex;
  gap: 0.35rem;
  padding: 0.45rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.tp-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.5rem 0.65rem 0.75rem;
}

.hint {
  font-size: 12px;
  color: #6a707a;
  padding: 0.75rem 0.25rem;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.card {
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: #0e1014;
  padding: 0.55rem 0.6rem;
}

.row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.4rem;
}

.row strong {
  font-size: 13px;
  font-weight: 600;
}

.status {
  flex-shrink: 0;
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #8b8790;
}

.status.in_progress {
  color: #5ec8c8;
}

.status.done {
  color: #00ff9d;
}

.status.cancelled {
  color: #6a707a;
}

.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.3rem;
}

.prio,
.escalated,
.sla {
  font-size: 10px;
  padding: 0.1rem 0.35rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #8b8790;
}

.prio.high {
  color: #e8c84a;
  border-color: rgba(232, 200, 74, 0.45);
}

.prio.critical {
  color: #e07a5f;
  border-color: rgba(224, 122, 95, 0.5);
}

.prio.low {
  color: #6a707a;
}

.escalated {
  color: #e07a5f;
  border-color: rgba(224, 122, 95, 0.55);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.sla.ok {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.35);
}

.sla.soon {
  color: #e8c84a;
  border-color: rgba(232, 200, 74, 0.4);
}

.sla.overdue {
  color: #e07a5f;
  border-color: rgba(224, 122, 95, 0.45);
}

.assignee {
  font-size: 10px;
  color: #8b8790;
}

.meta {
  margin: 0.3rem 0 0;
  font-size: 10px;
  color: #6a707a;
}

.sop {
  margin-top: 0.4rem;
}

.sop-tog {
  border: none;
  background: transparent;
  color: #5ec8c8;
  font-size: 11px;
  padding: 0;
  cursor: pointer;
}

.sop-list {
  list-style: none;
  margin: 0.35rem 0 0;
  padding: 0;
}

.sop-step {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  font-size: 11px;
  color: #c5cad3;
  margin-bottom: 0.2rem;
  cursor: pointer;
}

.sop-step .done {
  color: #6a707a;
  text-decoration: line-through;
}

.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.45rem;
}

.acts button {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: #c5cad3;
  font-size: 10px;
  padding: 0.2rem 0.4rem;
  cursor: pointer;
}

.acts button.locate,
.acts button.case {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.35);
}

.assign-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.4rem;
}

.assign-row label {
  font-size: 10px;
  color: #6a707a;
}

.assign-row select {
  flex: 1;
  min-width: 0;
  background: #0a0c10;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #e8e2d2;
  font-size: 11px;
  padding: 0.2rem 0.35rem;
}

.tp-foot {
  padding: 0.4rem 0.7rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 10px;
  color: #6a707a;
}
</style>
