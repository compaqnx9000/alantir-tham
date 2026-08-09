import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as aiApi from '@/api/ai';
import type { ChatMessage } from '@/types/ai';

export interface AiFocusObject {
  id: string;
  label: string;
  type?: string;
}

export const useAiStore = defineStore('ai', () => {
  const messages = ref<ChatMessage[]>([]);
  const loading = ref(false);
  const panelOpen = ref(false);
  const focusObject = ref<AiFocusObject | null>(null);

  async function ask(question: string, opts?: { objectId?: string }) {
    const objectId = opts?.objectId || focusObject.value?.id || undefined;
    const prefix =
      objectId && focusObject.value?.id === objectId && focusObject.value.label
        ? `[${focusObject.value.label}] `
        : objectId
          ? `[object:${objectId.slice(0, 8)}] `
          : '';
    messages.value.push({ role: 'user', content: `${prefix}${question}` });
    loading.value = true;
    try {
      const { data } = await aiApi.ask(question, { objectId });
      messages.value.push({
        role: 'assistant',
        content: data.answer,
        type: data.type,
        context: data.context,
        citations: data.citations,
        suggested: data.suggested,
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

  function clearFocus() {
    focusObject.value = null;
  }

  function openPanel() {
    panelOpen.value = true;
  }

  function closePanel() {
    panelOpen.value = false;
  }

  /** Open AI panel focused on a COP object. */
  function askAboutObject(obj: AiFocusObject, seedQuestion?: string) {
    focusObject.value = obj;
    panelOpen.value = true;
    if (seedQuestion?.trim()) {
      void ask(seedQuestion.trim(), { objectId: obj.id });
    }
  }

  return {
    messages,
    loading,
    panelOpen,
    focusObject,
    ask,
    clear,
    clearFocus,
    openPanel,
    closePanel,
    askAboutObject,
  };
});
