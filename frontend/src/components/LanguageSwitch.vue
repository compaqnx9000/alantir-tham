<template>
  <div class="lang-switch" :title="t('app.langTitle')">
    <button
      type="button"
      class="lang-btn"
      :class="{ active: locale === 'zh' }"
      @click="setLocale('zh')"
    >
      {{ t('app.langZh') }}
    </button>
    <span class="lang-sep" aria-hidden="true">/</span>
    <button
      type="button"
      class="lang-btn"
      :class="{ active: locale === 'en' }"
      @click="setLocale('en')"
    >
      {{ t('app.langEn') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from '@/composables/useI18n';

const { locale, t, setLocale } = useI18n();
</script>

<style scoped>
.lang-switch {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  margin-bottom: 0.55rem;
  user-select: none;
}

.lang-btn {
  min-width: 22px;
  padding: 0.2rem 0.25rem;
  border: none;
  background: transparent;
  color: var(--gotham-text-muted);
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.04em;
  cursor: pointer;
  line-height: 1.2;
}

.lang-btn:hover {
  color: var(--gotham-text);
}

.lang-btn.active {
  color: var(--gotham-accent);
  font-weight: 700;
}

.lang-sep {
  color: var(--gotham-text-dim);
  font-size: 10px;
  opacity: 0.7;
}
</style>
