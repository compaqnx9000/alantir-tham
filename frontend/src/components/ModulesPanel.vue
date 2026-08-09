<template>
  <aside v-if="open" v-draggable-panel class="modules" role="dialog" :aria-label="t('modules.title')">
    <header class="mod-head">
      <span class="mod-title">{{ t('modules.title') }}</span>
      <button type="button" class="close" :title="t('modules.close')" @click="emit('close')">✕</button>
    </header>

    <input
      v-model="query"
      type="search"
      class="search"
      autocomplete="off"
      spellcheck="false"
      :placeholder="t('modules.search')"
    />

    <nav class="cats">
      <button
        v-for="c in cats"
        :key="c.id"
        type="button"
        class="cat"
        :class="{ active: cat === c.id }"
        @click="cat = c.id"
      >
        {{ c.label }}
        <span class="cnt">{{ c.count }}</span>
      </button>
    </nav>

    <ul class="list">
      <li v-for="m in filtered" :key="m.id">
        <button type="button" class="mod-row" @click="pick(m.id)">
          <span class="ico" aria-hidden="true">
            <svg v-if="m.id === 'live_feed'" viewBox="0 0 24 24">
              <path
                d="M4.5 16.5c2.5-2.2 5.2-3.3 7.5-3.3s5 1.1 7.5 3.3M7 13.2c1.7-1.4 3.4-2.1 5-2.1s3.3.7 5 2.1M9.5 9.8c.9-.7 1.9-1 2.5-1s1.6.3 2.5 1"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
              />
              <circle cx="12" cy="18.5" r="1.2" fill="currentColor" />
            </svg>
            <svg v-else-if="m.id === 'telemetry'" viewBox="0 0 24 24">
              <path
                d="M5 18V6M9 18v-7M13 18V9M17 18V4M21 18H3"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <svg v-else-if="m.id === 'tracks'" viewBox="0 0 24 24">
              <path
                d="M4 16.5 9 8l3.5 5.5L16 9l4 7.5"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linejoin="round"
              />
              <circle cx="9" cy="8" r="1.2" fill="currentColor" />
              <circle cx="16" cy="9" r="1.2" fill="currentColor" />
            </svg>
            <svg v-else-if="m.id === 'alerts'" viewBox="0 0 24 24">
              <path
                d="M12 4.5 19 18H5L12 4.5Z"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linejoin="round"
              />
              <path d="M12 10v4M12 16.2v.3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
            <svg v-else-if="m.id === 'areas'" viewBox="0 0 24 24">
              <path
                d="M5 7.5 12 4l7 3.5v9L12 20l-7-3.5v-9Z"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linejoin="round"
              />
            </svg>
            <svg v-else-if="m.id === 'ai'" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.4" />
              <path
                d="M9 13c.8 1 1.8 1.5 3 1.5s2.2-.5 3-1.5M10 10h.01M14 10h.01"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
              />
            </svg>
            <svg v-else-if="m.id === 'tasks'" viewBox="0 0 24 24">
              <path
                d="M5 6h14M5 12h14M5 18h9"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
              />
              <path d="m15 16 2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
            <svg v-else-if="m.id === 'geo_analysis'" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.4" />
              <circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4" />
              <circle cx="12" cy="12" r="1.2" fill="currentColor" />
            </svg>
            <svg v-else viewBox="0 0 24 24">
              <rect
                x="3.5"
                y="6.5"
                width="13"
                height="11"
                rx="1.2"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
              />
              <path d="M16.5 10.5 20.5 8v8l-4-2.5Z" fill="none" stroke="currentColor" stroke-width="1.4" />
            </svg>
          </span>
          <span class="meta">
            <strong>{{ m.title }}</strong>
            <span class="desc">{{ m.desc }}</span>
          </span>
        </button>
      </li>
    </ul>

    <footer class="mod-foot gotham-mono">
      <span>{{ t('modules.hint') }}</span>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from '@/composables/useI18n';

export type ModuleId =
  | 'live_feed'
  | 'live_webcams'
  | 'telemetry'
  | 'tracks'
  | 'alerts'
  | 'areas'
  | 'ai'
  | 'tasks'
  | 'watchlist'
  | 'geo_analysis';

defineProps<{ open: boolean }>();
const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'open-module', id: ModuleId): void;
}>();

const { t, locale } = useI18n();
const query = ref('');
const cat = ref<'all' | 'ops' | 'media'>('all');

const modules = computed(() => {
  void locale.value;
  return [
    {
      id: 'alerts' as const,
      title: t('modules.alerts'),
      desc: t('modules.alertsDesc'),
      cat: 'ops' as const,
    },
    {
      id: 'watchlist' as const,
      title: t('modules.watchlist'),
      desc: t('modules.watchlistDesc'),
      cat: 'ops' as const,
    },
    {
      id: 'areas' as const,
      title: t('modules.areas'),
      desc: t('modules.areasDesc'),
      cat: 'ops' as const,
    },
    {
      id: 'ai' as const,
      title: t('modules.ai'),
      desc: t('modules.aiDesc'),
      cat: 'ops' as const,
    },
    {
      id: 'telemetry' as const,
      title: t('modules.telemetry'),
      desc: t('modules.telemetryDesc'),
      cat: 'ops' as const,
    },
    {
      id: 'tracks' as const,
      title: t('modules.tracks'),
      desc: t('modules.tracksDesc'),
      cat: 'ops' as const,
    },
    {
      id: 'tasks' as const,
      title: t('modules.tasks'),
      desc: t('modules.tasksDesc'),
      cat: 'ops' as const,
    },
    {
      id: 'geo_analysis' as const,
      title: t('modules.geo'),
      desc: t('modules.geoDesc'),
      cat: 'ops' as const,
    },
    {
      id: 'live_feed' as const,
      title: t('modules.liveFeed'),
      desc: t('modules.liveFeedDesc'),
      cat: 'media' as const,
    },
    {
      id: 'live_webcams' as const,
      title: t('modules.liveWebcams'),
      desc: t('modules.liveWebcamsDesc'),
      cat: 'media' as const,
    },
  ];
});

const cats = computed(() => {
  void locale.value;
  const all = modules.value;
  return [
    { id: 'all' as const, label: t('modules.catAll'), count: all.length },
    { id: 'ops' as const, label: t('modules.catOps'), count: all.filter((m) => m.cat === 'ops').length },
    { id: 'media' as const, label: t('modules.catMedia'), count: all.filter((m) => m.cat === 'media').length },
  ];
});

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  return modules.value.filter((m) => {
    if (cat.value !== 'all' && m.cat !== cat.value) return false;
    if (!q) return true;
    return m.title.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q);
  });
});

function pick(id: ModuleId) {
  emit('open-module', id);
}
</script>

<style scoped>
.modules {
  position: absolute;
  top: 58px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  width: min(420px, calc(100vw - 32px));
  max-height: min(560px, calc(100vh - 80px));
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.85rem;
  background: rgba(12, 14, 18, 0.96);
  border: 1px solid var(--gotham-border);
  border-radius: 4px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.55);
  color: var(--gotham-text);
}

.mod-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.mod-title {
  font-size: 12px;
  letter-spacing: 0.12em;
  font-weight: 600;
  color: var(--gotham-text-muted);
}

.close {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: var(--gotham-text-dim);
  cursor: pointer;
}

.close:hover {
  color: var(--gotham-accent);
}

.search {
  width: 100%;
  box-sizing: border-box;
  padding: 0.5rem 0.65rem;
  background: #161920;
  border: 1px solid var(--gotham-border);
  border-radius: 2px;
  color: var(--gotham-text);
  font-size: 12px;
}

.search::placeholder {
  color: #5a6068;
}

.cats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.cat {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.28rem 0.55rem;
  border: 1px solid var(--gotham-border);
  border-radius: 2px;
  background: transparent;
  color: var(--gotham-text-muted);
  font-size: 10px;
  letter-spacing: 0.08em;
  cursor: pointer;
}

.cat.active,
.cat:hover {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.45);
}

.cnt {
  opacity: 0.7;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-height: 0;
}

.mod-row {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.7rem 0.65rem;
  border: 1px solid var(--gotham-border);
  border-radius: 2px;
  background: rgba(18, 21, 26, 0.9);
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.mod-row:hover {
  border-color: rgba(212, 160, 23, 0.4);
  background: rgba(212, 160, 23, 0.06);
}

.ico {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--gotham-border);
  border-radius: 2px;
  color: var(--gotham-text-muted);
}

.mod-row:hover .ico {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.4);
}

.ico svg {
  width: 20px;
  height: 20px;
}

.meta {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.meta strong {
  font-size: 13px;
  letter-spacing: 0.06em;
  font-weight: 700;
}

.desc {
  font-size: 11px;
  color: #7a8088;
  line-height: 1.35;
}

.mod-foot {
  font-size: 10px;
  color: #6a707a;
  letter-spacing: 0.04em;
}
</style>
