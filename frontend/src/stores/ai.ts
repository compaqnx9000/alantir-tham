import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as aiApi from '@/api/ai';
import type { ChatMessage } from '@/types/ai';

export const useAiStore = defineStore('ai', () => {
  const messages = ref<ChatMessage[]>([]);
  const loading = ref(false);

  async function ask(question: string) {
    messages.value.push({ role: 'user', content: question });
    loading.value = true;
    try {
      const { data } = await aiApi.ask(question);
      messages.value.push({
        role: 'assistant',
        content: data.answer,
        type: data.type,
        context: data.context,
      });
    } catch (err: any) {
      messages.value.push({
        role: 'assistant',
        content: err.response?.data?.message || 'AI 服务暂时不可用',
      });
    } finally {
      loading.value = false;
    }
  }

  function clear() {
    messages.value = [];
  }

  return { messages, loading, ask, clear };
});
