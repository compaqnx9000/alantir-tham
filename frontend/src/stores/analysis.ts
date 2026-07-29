import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as aiApi from '@/api/ai';

export const useAnalysisStore = defineStore('analysis', () => {
  const result = ref('');
  const loading = ref(false);
  const history = ref<{ type: string; result: string; time: string }[]>([]);

  async function run(type: string, question = '') {
    loading.value = true;
    try {
      const { data } = await aiApi.analyze(type, question);
      result.value = data.result;
      history.value.unshift({
        type,
        result: data.result,
        time: new Date().toLocaleString(),
      });
    } catch (err: any) {
      result.value = err.response?.data?.message || '分析失败';
    } finally {
      loading.value = false;
    }
  }

  return { result, loading, history, run };
});
