import { defineStore } from 'pinia';
import { ref } from 'vue';

export type RecentObject = {
  id: string;
  title: string;
  lat?: number | null;
  lng?: number | null;
  at: number;
};

const KEY = 'sa.recentObjects';
const MAX = 8;

function load(): RecentObject[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export const useRecentObjectsStore = defineStore('recentObjects', () => {
  const items = ref<RecentObject[]>(load());

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(items.value));
    } catch {
      // ignore quota
    }
  }

  function push(entry: Omit<RecentObject, 'at'>) {
    if (!entry.id) return;
    const next = items.value.filter((x) => x.id !== entry.id);
    next.unshift({ ...entry, at: Date.now() });
    items.value = next.slice(0, MAX);
    persist();
  }

  function clear() {
    items.value = [];
    persist();
  }

  return { items, push, clear };
});
