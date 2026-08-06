<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="confirm-root"
      role="presentation"
      @keydown.esc.prevent="emit('cancel')"
    >
      <div class="confirm-backdrop" @click="emit('cancel')" />
      <div
        class="confirm-box"
        role="alertdialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        :aria-describedby="bodyId"
      >
        <p :id="titleId" class="gotham-label">{{ title }}</p>
        <p :id="bodyId" class="confirm-msg">{{ message }}</p>
        <div class="confirm-acts">
          <button type="button" class="ghost" @click="emit('cancel')">{{ cancelLabel }}</button>
          <button type="button" class="danger" autofocus @click="emit('confirm')">
            {{ confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed } from 'vue';

withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
  }>(),
  {
    title: '',
    confirmLabel: 'OK',
    cancelLabel: 'Cancel',
  }
);

const emit = defineEmits<{
  (e: 'confirm'): void;
  (e: 'cancel'): void;
}>();

const uid = Math.random().toString(36).slice(2, 8);
const titleId = computed(() => `confirm-title-${uid}`);
const bodyId = computed(() => `confirm-body-${uid}`);
</script>

<style scoped>
.confirm-root {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
}

.confirm-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
}

.confirm-box {
  position: relative;
  z-index: 1;
  width: min(360px, 100%);
  padding: 1rem 1.1rem 0.9rem;
  background: #12151a;
  border: 1px solid rgba(0, 255, 157, 0.28);
  border-radius: 8px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65);
}

.confirm-box .gotham-label {
  margin: 0 0 0.45rem;
}

.confirm-msg {
  margin: 0 0 1rem;
  font-size: 13px;
  line-height: 1.5;
  color: #e8e2d2;
}

.confirm-acts {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
}

.ghost,
.danger {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: #8b8790;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.4rem 0.75rem;
  cursor: pointer;
  border-radius: 2px;
}

.ghost:hover {
  color: #e8e2d2;
  border-color: rgba(255, 255, 255, 0.3);
}

.danger {
  color: #e8b4ac;
  border-color: rgba(196, 92, 74, 0.55);
  background: rgba(196, 92, 74, 0.12);
}

.danger:hover {
  color: #fff;
  border-color: rgba(196, 92, 74, 0.8);
  background: rgba(196, 92, 74, 0.22);
}
</style>
