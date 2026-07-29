import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as rulesApi from '@/api/alert-rules';
import type { AlertRule } from '@/types/alert';

export const useAlertRulesStore = defineStore('alertRules', () => {
  const rules = ref<AlertRule[]>([]);
  const loading = ref(false);

  async function fetch() {
    loading.value = true;
    try {
      const { data } = await rulesApi.getRules();
      rules.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function create(rule: Partial<AlertRule>) {
    const { data } = await rulesApi.createRule(rule);
    rules.value.unshift(data);
    return data;
  }

  async function remove(id: string) {
    await rulesApi.deleteRule(id);
    rules.value = rules.value.filter((r) => r.id !== id);
  }

  return { rules, loading, fetch, create, remove };
});
