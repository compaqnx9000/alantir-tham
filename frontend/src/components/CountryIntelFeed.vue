<template>
  <div class="intel-feed">
    <header class="feed-stats gotham-mono">
      <span class="stat-total">{{ page.totalArticles }} ARTICLES</span>
      <span class="stat-crit">{{ criticalCount }} CRITICAL</span>
      <span class="stat-high">{{ highCount }} HIGH</span>
    </header>

    <nav class="feed-filters">
      <button
        v-for="f in filters"
        :key="f.id"
        type="button"
        class="filter"
        :class="[filterClass(f.id), { active: activeFilter === f.id }]"
        @click="activeFilter = f.id"
      >
        {{ f.label }}
      </button>
    </nav>

    <ul class="article-list">
      <li v-for="a in filteredArticles" :key="a.id" class="article">
        <div class="article-meta">
          <span class="sev" :class="'sev-' + a.severity">{{ a.severity }}</span>
          <span class="age">{{ a.age }}</span>
        </div>
        <p class="title">{{ a.title }}</p>
        <span class="source">{{ a.source }}</span>
      </li>
      <li v-if="!filteredArticles.length" class="empty">No articles in this filter</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { IntelFilterId, IntelPage } from '@/types/countryIntel';
import { INTEL_FILTERS } from '@/types/countryIntel';

const props = defineProps<{ page: IntelPage }>();

const filters = INTEL_FILTERS;
const activeFilter = ref<IntelFilterId>('ALL');

watch(
  () => props.page,
  () => {
    activeFilter.value = 'ALL';
  }
);

const criticalCount = computed(
  () => props.page.articles.filter((a) => a.severity === 'CRIT').length
);
const highCount = computed(
  () => props.page.articles.filter((a) => a.severity === 'HIGH').length
);

const filteredArticles = computed(() => {
  if (activeFilter.value === 'ALL') return props.page.articles;
  return props.page.articles
    .filter((a) => a.severity === activeFilter.value)
    .slice()
    .sort((a, b) => a.ageMinutes - b.ageMinutes);
});

function filterClass(id: IntelFilterId) {
  if (id === 'ALL') return 'f-all';
  if (id === 'CRIT') return 'f-crit';
  if (id === 'HIGH') return 'f-high';
  if (id === 'MED') return 'f-med';
  return 'f-low';
}
</script>

<style scoped>
.intel-feed {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  flex: 1;
  min-height: 0;
  height: 100%;
}

.feed-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  font-size: 11px;
  letter-spacing: 0.08em;
  flex-shrink: 0;
}

.stat-total {
  color: #7a8088;
}

.stat-crit {
  color: #f56c6c;
}

.stat-high {
  color: #e6a23c;
}

.feed-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  flex-shrink: 0;
}

.filter {
  padding: 0.32rem 0.55rem;
  font-size: 10px;
  letter-spacing: 0.1em;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: #5a6068;
  cursor: pointer;
}

.filter:hover:not(.active) {
  color: #9aa0a8;
}

.filter.active.f-all,
.filter.active.f-low {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.55);
}

.filter.active.f-crit {
  color: #f56c6c;
  border-color: rgba(245, 108, 108, 0.65);
}

.filter.active.f-high {
  color: #e6a23c;
  border-color: rgba(230, 162, 60, 0.65);
}

.filter.active.f-med {
  color: #e6c84a;
  border-color: rgba(230, 200, 74, 0.65);
}

.article-list {
  list-style: none;
  margin: 0;
  padding: 0 0.15rem 0.5rem 0;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.article {
  padding: 0.85rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.article:last-child {
  border-bottom: none;
}

.article-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.sev {
  display: inline-flex;
  align-items: center;
  padding: 0.12rem 0.4rem;
  font-size: 10px;
  letter-spacing: 0.08em;
  font-weight: 600;
  border-radius: 2px;
  border: 1px solid transparent;
}

.sev-CRIT {
  color: #f56c6c;
  border-color: rgba(245, 108, 108, 0.55);
  background: rgba(245, 108, 108, 0.12);
}

.sev-HIGH {
  color: #e6a23c;
  border-color: rgba(230, 162, 60, 0.55);
  background: rgba(230, 162, 60, 0.12);
}

.sev-MED {
  color: #e6c84a;
  border-color: rgba(230, 200, 74, 0.5);
  background: rgba(230, 200, 74, 0.1);
}

.sev-LOW {
  color: #9aa0a8;
  border-color: transparent;
  background: transparent;
  padding-left: 0;
}

.age {
  font-size: 11px;
  color: #5a6068;
  flex-shrink: 0;
}

.title {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: #d8d8d8;
  font-weight: 500;
}

.source {
  font-size: 11px;
  color: #5a6068;
}

.empty {
  padding: 2rem 0;
  text-align: center;
  color: #5a6068;
  font-size: 12px;
  border: none;
}
</style>
