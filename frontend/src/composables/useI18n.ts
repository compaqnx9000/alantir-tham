import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { messages, type MessageKey } from '@/i18n/messages';
import { useLocaleStore } from '@/stores/locale';

export function useI18n() {
  const store = useLocaleStore();
  const { locale } = storeToRefs(store);

  function t(key: MessageKey | string, fallback?: string): string {
    const pack = messages[locale.value] || messages.zh;
    const hit = (pack as Record<string, string>)[key];
    if (hit) return hit;
    const zh = (messages.zh as Record<string, string>)[key];
    return fallback ?? zh ?? key;
  }

  const localeLabel = computed(() => (locale.value === 'zh' ? '中文' : 'English'));

  return {
    locale,
    localeLabel,
    t,
    setLocale: store.setLocale,
    toggleLocale: store.toggle,
  };
}
