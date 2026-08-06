<template>
  <div class="redirect gotham-mono">…</div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAiStore } from '@/stores/ai';

/** Legacy route — AI chat lives on the globe COP now. */
const router = useRouter();
const ai = useAiStore();

onMounted(() => {
  ai.openPanel();
  void router.replace({ path: '/globe', query: { ai: '1' } });
});
</script>

<style scoped>
.redirect {
  padding: 1rem;
  color: var(--gotham-text-muted);
  font-size: 11px;
}
</style>
