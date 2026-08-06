<template>
  <div class="object-search" :class="{ compact, open: menuOpen }">
    <label class="sr-only" for="object-search-input">{{ t('object.search') }}</label>
    <div class="field">
      <span class="ico" aria-hidden="true">⌕</span>
      <input
        id="object-search-input"
        ref="inputRef"
        v-model="query"
        type="search"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('object.searchPlaceholder')"
        @focus="menuOpen = true"
        @keydown.escape="onEsc"
        @keydown.enter.prevent="pickFirst"
      />
      <button
        v-if="query"
        type="button"
        class="clear"
        :title="t('object.clear')"
        @click="clear"
      >
        ✕
      </button>
    </div>

    <div
      v-if="menuOpen && (query.trim() || results.length || searching || err || showRecent)"
      class="menu"
    >
      <template v-if="showRecent">
        <div class="recent-head">
          <span class="gotham-label">{{ t('object.recent') }}</span>
          <button type="button" class="linkish" @click="recent.clear()">{{ t('object.recentClear') }}</button>
        </div>
        <ul v-if="recent.items.length">
          <li v-for="row in recent.items" :key="row.id">
            <button type="button" class="hit" @click="pickRecent(row)">
              <span class="type gotham-mono">REC</span>
              <span class="name">{{ row.title || '—' }}</span>
              <span class="meta gotham-mono">{{ row.id.slice(0, 8) }}</span>
            </button>
          </li>
        </ul>
        <div v-else class="hint">{{ t('object.recentEmpty') }}</div>
      </template>
      <template v-else>
        <div v-if="searching" class="hint">{{ t('object.searching') }}</div>
        <div v-else-if="err" class="hint err">{{ err }}</div>
        <div v-else-if="query.trim().length < 2" class="hint">{{ t('object.searchHint') }}</div>
        <div v-else-if="!results.length" class="hint">{{ t('object.empty') }}</div>
        <ul v-else>
          <li v-for="row in results" :key="row.id">
            <button type="button" class="hit" @click="pick(row)">
              <span class="type gotham-mono">{{ typeLabel(row.type) }}</span>
              <span class="name">{{ row.name || '—' }}</span>
              <span class="meta gotham-mono">
                {{ metaLine(row) }}
              </span>
            </button>
          </li>
        </ul>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { searchObjects, type OntologyObject } from '@/api/objects';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useRecentObjectsStore, type RecentObject } from '@/stores/recentObjects';
import { useI18n } from '@/composables/useI18n';

defineProps<{ compact?: boolean }>();

const { t, locale } = useI18n();
const selected = useSelectedObjectStore();
const recent = useRecentObjectsStore();

function typeLabel(type: string) {
  void locale.value;
  return t(`objectType.${type.toLowerCase()}`, type.toUpperCase());
}

const showRecent = computed(() => menuOpen.value && !query.value.trim());

const query = ref('');
const results = ref<OntologyObject[]>([]);
const searching = ref(false);
const err = ref('');
const menuOpen = ref(false);
const inputRef = ref<HTMLInputElement | null>(null);
let debounceTimer: number | undefined;
let seq = 0;

function metaLine(row: OntologyObject) {
  const mmsi = row.props?.mmsi;
  if (mmsi) return `MMSI ${mmsi}`;
  if (row.lat != null && row.lng != null) {
    return `${row.lat.toFixed(2)}, ${row.lng.toFixed(2)}`;
  }
  return row.id.slice(0, 8);
}

async function runSearch(q: string) {
  const trimmed = q.trim();
  if (trimmed.length < 2) {
    results.value = [];
    searching.value = false;
    err.value = '';
    return;
  }
  const my = ++seq;
  searching.value = true;
  err.value = '';
  try {
    const res = await searchObjects({ q: trimmed, limit: 12 });
    if (my !== seq) return;
    results.value = res.data?.data || [];
  } catch (e: any) {
    if (my !== seq) return;
    results.value = [];
    const timedOut = e?.code === 'ECONNABORTED' || /timeout/i.test(String(e?.message || ''));
    err.value = timedOut
      ? t('object.searchFailed')
      : e?.response?.data?.message || e?.message || t('object.searchFailed');
  } finally {
    if (my === seq) searching.value = false;
  }
}

function scheduleSearch(q: string) {
  if (debounceTimer != null) window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    debounceTimer = undefined;
    void runSearch(q);
  }, 280);
}

watch(query, (q) => {
  menuOpen.value = true;
  scheduleSearch(q);
});

function pick(row: OntologyObject) {
  selected.openById(row.id, {
    title: row.name,
    lat: row.lat,
    lng: row.lng,
  });
  menuOpen.value = false;
}

function pickRecent(row: RecentObject) {
  selected.openById(row.id, {
    title: row.title,
    lat: row.lat,
    lng: row.lng,
  });
  menuOpen.value = false;
}

function pickFirst() {
  if (showRecent.value && recent.items[0]) {
    pickRecent(recent.items[0]);
    return;
  }
  if (results.value[0]) pick(results.value[0]);
}

function focus() {
  menuOpen.value = true;
  inputRef.value?.focus();
}

defineExpose({ focus });

function clear() {
  query.value = '';
  results.value = [];
  err.value = '';
  inputRef.value?.focus();
}

function onEsc() {
  if (query.value) clear();
  else menuOpen.value = false;
}

function onDocPointer(ev: PointerEvent) {
  const el = (ev.target as HTMLElement | null)?.closest?.('.object-search');
  if (!el) menuOpen.value = false;
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointer, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocPointer, true);
  if (debounceTimer != null) window.clearTimeout(debounceTimer);
});
</script>

<style scoped>
.object-search {
  position: relative;
  width: min(360px, calc(100vw - 120px));
  z-index: 28;
}

.object-search.compact {
  width: min(280px, 40vw);
}

.field {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  height: 34px;
  padding: 0 0.55rem 0 0.65rem;
  background: rgba(12, 14, 18, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 2px;
  backdrop-filter: blur(8px);
}

.object-search.open .field,
.field:focus-within {
  border-color: rgba(212, 160, 23, 0.45);
}

.recent-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.35rem 0.55rem 0.15rem;
}

.linkish {
  border: none;
  background: transparent;
  color: #6a707a;
  font-size: 10px;
  cursor: pointer;
}

.linkish:hover {
  color: var(--gotham-accent);
}

.ico {
  color: #8b8790;
  font-size: 13px;
  line-height: 1;
}

input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: none;
  outline: none;
  background: transparent;
  color: #e8e2d2;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 12px;
  letter-spacing: 0.02em;
}

input::placeholder {
  color: #6a707a;
}

.clear {
  width: 20px;
  height: 20px;
  border: none;
  background: transparent;
  color: #6a707a;
  cursor: pointer;
  font-size: 11px;
}

.clear:hover {
  color: #e8e2d2;
}

.menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  max-height: min(360px, 50vh);
  overflow: auto;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 2px;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
}

.hint {
  padding: 0.65rem 0.75rem;
  font-size: 11px;
  color: #6a707a;
}

.hint.err {
  color: #c45c4a;
}

ul {
  list-style: none;
  margin: 0;
  padding: 0.25rem 0;
}

.hit {
  width: 100%;
  display: grid;
  grid-template-columns: 72px 1fr;
  grid-template-rows: auto auto;
  column-gap: 0.55rem;
  row-gap: 0.1rem;
  padding: 0.45rem 0.75rem;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: #e8e2d2;
}

.hit:hover {
  background: rgba(212, 160, 23, 0.08);
}

.type {
  grid-row: 1 / span 2;
  align-self: center;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #d4a017;
}

.name {
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta {
  font-size: 10px;
  color: #6a707a;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
</style>
