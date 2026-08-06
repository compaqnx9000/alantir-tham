<template>
  <div class="ws-page">
    <header class="ws-head">
      <div class="ws-titles">
        <p v-if="eyebrow" class="gotham-label">{{ eyebrow }}</p>
        <h1>{{ title }}</h1>
      </div>
      <div v-if="$slots.actions" class="ws-actions">
        <slot name="actions" />
      </div>
    </header>
    <div class="ws-body" :class="{ scroll }">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    eyebrow?: string;
    title: string;
    /** When true, body scrolls as a whole; default fills and lets children scroll. */
    scroll?: boolean;
  }>(),
  { scroll: false }
);
</script>

<style scoped>
.ws-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.ws-head {
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.55rem 0.85rem 0.5rem;
  border-bottom: 1px solid var(--gotham-border);
  background: #0a0c10;
}

.ws-titles h1 {
  margin: 0.1rem 0 0;
  font-size: 1.05rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--gotham-text);
}

.ws-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.ws-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0.65rem 0.85rem 0.75rem;
  overflow: hidden;
}

.ws-body.scroll {
  overflow: auto;
  display: block;
}
</style>
