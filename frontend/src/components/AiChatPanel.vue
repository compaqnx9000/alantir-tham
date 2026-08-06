<template>
  <aside
    v-if="open"
    v-draggable-panel
    class="ai-panel"
    :class="{ 'focus-on': store.focusObject }"
    role="dialog"
    :aria-label="t('aiPanel.panelTitle')"
  >
    <header class="ai-head">
      <span class="gotham-label">{{ t('aiPanel.panelTitle') }}</span>
      <div class="ai-right">
        <button type="button" class="ghost" @click="store.clear">{{ t('aiPanel.clear') }}</button>
        <button type="button" class="close" :title="t('aiPanel.close')" @click="emit('close')">
          ✕
        </button>
      </div>
    </header>

    <div v-if="store.focusObject" class="focus-bar">
      <span class="focus-label gotham-mono">{{ t('aiPanel.focus') }}</span>
      <strong class="focus-name">{{ store.focusObject.label }}</strong>
      <button type="button" class="ghost clear-focus" @click="store.clearFocus()">
        {{ t('aiPanel.clearFocus') }}
      </button>
    </div>

    <div class="ai-body">
      <div v-if="!store.messages.length && !store.loading" class="hint">
        {{ store.focusObject ? t('aiPanel.emptyFocus') : t('aiPanel.empty') }}
      </div>
      <div
        v-for="(msg, idx) in store.messages"
        :key="idx"
        class="msg"
        :class="msg.role"
      >
        <p v-if="msg.role === 'assistant' && msg.type" class="type gotham-mono">{{ msg.type }}</p>
        <p>{{ msg.content }}</p>
      </div>
      <div v-if="store.loading" class="msg assistant">
        <p class="thinking">{{ t('aiPanel.thinking') }}</p>
      </div>
    </div>

    <form class="ai-input" @submit.prevent="onAsk">
      <input
        v-model="question"
        type="text"
        :placeholder="
          store.focusObject ? t('aiPanel.placeholderFocus') : t('aiPanel.placeholder')
        "
        :disabled="store.loading"
      />
      <button type="submit" class="primary" :disabled="store.loading || !question.trim()">
        {{ t('aiPanel.send') }}
      </button>
    </form>
  </aside>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useAiStore } from '@/stores/ai';
import { useI18n } from '@/composables/useI18n';

defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useI18n();
const store = useAiStore();
const question = ref('');

async function onAsk() {
  const q = question.value.trim();
  if (!q) return;
  question.value = '';
  await store.ask(q);
}
</script>

<style scoped>
.ai-panel {
  position: absolute;
  top: 58px;
  right: 16px;
  z-index: 34;
  width: min(380px, calc(100vw - 48px));
  height: min(520px, calc(100vh - 110px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  color: #e8e2d2;
}

.ai-panel.focus-on {
  /* Sit left of the object panel so both stay usable */
  right: min(420px, calc(100vw - 400px));
}

.ai-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: #0c0e12;
  cursor: grab;
  flex-shrink: 0;
}

.focus-bar {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.7rem;
  border-bottom: 1px solid rgba(212, 160, 23, 0.2);
  background: rgba(212, 160, 23, 0.06);
  flex-shrink: 0;
}

.focus-label {
  font-size: 10px;
  color: var(--gotham-accent);
  letter-spacing: 0.06em;
  flex-shrink: 0;
}

.focus-name {
  flex: 1;
  min-width: 0;
  font-size: 11px;
  color: #e8e2d2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clear-focus {
  flex-shrink: 0;
}

.ai-right {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  padding: 0.2rem 0.4rem;
  cursor: pointer;
}

.ghost:hover {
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

.ai-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.55rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.hint {
  font-size: 11px;
  color: #6a707a;
  padding: 0.5rem 0.15rem;
}

.msg {
  max-width: 92%;
  padding: 0.45rem 0.6rem;
  border: 1px solid var(--gotham-border);
  background: rgba(255, 255, 255, 0.03);
  font-size: 12px;
}

.msg p {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

.msg.user {
  align-self: flex-end;
  border-color: rgba(212, 160, 23, 0.4);
  background: var(--gotham-accent-soft);
}

.msg.assistant {
  align-self: flex-start;
}

.type {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--gotham-accent);
  margin-bottom: 0.25rem !important;
}

.thinking {
  color: var(--gotham-text-muted);
  font-family: var(--font-mono);
  font-size: 11px;
}

.ai-input {
  display: flex;
  gap: 0.4rem;
  padding: 0.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: #0a0c10;
  flex-shrink: 0;
}

.ai-input input {
  flex: 1;
  min-width: 0;
}
</style>
