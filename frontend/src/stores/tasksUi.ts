import { defineStore } from 'pinia';
import { ref } from 'vue';
import { listTasks, updateTask, type Task, type TaskStatus } from '@/api/tasks';

export const useTasksUiStore = defineStore('tasksUi', () => {
  const panelOpen = ref(false);
  const items = ref<Task[]>([]);
  const loading = ref(false);
  const filter = ref<'open' | 'all'>('open');
  const highlightId = ref<string | null>(null);

  async function refresh() {
    loading.value = true;
    try {
      const res = await listTasks({ limit: 50 });
      let rows = res.data?.data || [];
      if (filter.value === 'open') {
        rows = rows.filter((t) => t.status === 'open' || t.status === 'in_progress');
      }
      items.value = rows;
    } catch {
      items.value = [];
    } finally {
      loading.value = false;
    }
  }

  async function setStatus(id: string, status: TaskStatus) {
    await updateTask(id, { status });
    await refresh();
  }

  function openPanel(taskId?: string) {
    panelOpen.value = true;
    highlightId.value = taskId || null;
  }

  function closePanel() {
    panelOpen.value = false;
    highlightId.value = null;
  }

  return {
    panelOpen,
    items,
    loading,
    filter,
    highlightId,
    refresh,
    setStatus,
    openPanel,
    closePanel,
  };
});
