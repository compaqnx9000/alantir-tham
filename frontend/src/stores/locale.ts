import { defineStore } from 'pinia';
import type { Locale } from '@/i18n/messages';

const STORAGE_KEY = 'sa-locale';

function readInitial(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  const nav = typeof navigator !== 'undefined' ? navigator.language : '';
  return nav.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export const useLocaleStore = defineStore('locale', {
  state: () => ({
    locale: readInitial() as Locale,
  }),
  actions: {
    setLocale(locale: Locale) {
      this.locale = locale;
      try {
        localStorage.setItem(STORAGE_KEY, locale);
      } catch {
        // ignore
      }
      if (typeof document !== 'undefined') {
        document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
      }
    },
    toggle() {
      this.setLocale(this.locale === 'zh' ? 'en' : 'zh');
    },
  },
});
