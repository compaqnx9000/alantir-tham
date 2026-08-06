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
          <p class="meta gotham-mono">
            {{ task.objectName || task.alertRuleName || '—' }}
            · {{ fmt(task.createdAt) }}
          </p>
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
          </div>
        </li>
      </ul>
    </div>

    <footer class="tp-foot gotham-mono">{{ t('tasksPanel.hint') }}</footer>
  </aside>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { useTasksUiStore } from '@/stores/tasksUi';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import type { Task } from '@/api/tasks';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t, locale } = useI18n();
const store = useTasksUiStore();
const selectedObject = useSelectedObjectStore();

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

function setFilter(f: 'open' | 'all') {
  store.filter = f;
  void store.refresh();
}

function openObject(task: Task) {
  if (!task.objectId) return;
  selectedObject.openById(task.objectId, { title: task.objectName || task.title });
}

watch(
  () => props.open,
  (on) => {
    if (on) void store.refresh();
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
  width: min(340px, calc(100vw - 48px));
  max-height: min(620px, calc(100vh - 96px));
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

.tp-toolbar {
  display: flex;
  gap: 0.35rem;
  padding: 0.45rem 0.65rem;
}

.tp-body {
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
  border-left: 2px solid rgba(212, 160, 23, 0.55);
  background: rgba(255, 255, 255, 0.02);
}

.row {
  display: flex;
  justify-content: space-between;
  gap: 0.4rem;
}

.row strong {
  font-size: 12px;
}

.status {
  font-size: 10px;
  letter-spacing: 0.05em;
  padding: 0.05rem 0.3rem;
  border: 1px solid var(--gotham-border);
  flex-shrink: 0;
}

.status.open {
  color: var(--gotham-accent);
}
.status.in_progress {
  color: #6a8a9e;
}
.status.done {
  color: var(--gotham-success);
}
.status.cancelled {
  color: var(--gotham-text-dim);
}

.meta {
  margin: 0.3rem 0;
  font-size: 10px;
  color: #6a707a;
}

.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.acts button {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--gotham-text-muted);
  font-size: 10px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  padding: 0.2rem 0.4rem;
  cursor: pointer;
}

.acts button.locate {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.45);
}

.tp-foot {
  padding: 0.4rem 0.7rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
  font-size: 10px;
  color: #6a707a;
}
</style>
