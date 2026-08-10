<template>
  <aside
    v-if="open"
    v-draggable-panel
    class="areas-panel"
    role="dialog"
    :aria-label="t('areasPanel.panelTitle')"
  >
    <header class="ar-head">
      <span class="gotham-label">{{ t('areasPanel.panelTitle') }}</span>
      <div class="ar-right">
        <span class="cnt gotham-mono">{{ store.areas.length }}</span>
        <button type="button" class="ghost" :disabled="store.loading" @click="refresh">
          {{ t('areasPanel.refresh') }}
        </button>
        <button type="button" class="ghost manage" @click="goManage">
          {{ t('areasPanel.manage') }}
        </button>
        <button type="button" class="close" :title="t('areasPanel.close')" @click="emit('close')">
          ✕
        </button>
      </div>
    </header>

    <div class="ar-body">
      <div v-if="store.loading && !store.areas.length" class="hint">{{ t('areasPanel.loading') }}</div>
      <div v-else-if="!store.areas.length" class="hint">{{ t('areasPanel.empty') }}</div>
      <ul v-else class="list">
        <li v-for="area in store.areas" :key="area.id" class="area-item">
          <button
            type="button"
            class="row"
            :class="{ geo: !!centroid(area) }"
            :disabled="!centroid(area)"
            @click="onPick(area)"
          >
            <div class="row-top">
              <strong>{{ area.name }}</strong>
              <span class="type gotham-mono">{{ area.type }}</span>
            </div>
            <div v-if="centroid(area)" class="geo gotham-mono">
              {{ centroid(area)!.lat.toFixed(4) }}, {{ centroid(area)!.lng.toFixed(4) }}
              <span class="goto">→ {{ t('areasPanel.locate') }}</span>
            </div>
            <div v-else class="hint-inline">{{ t('areasPanel.noGeo') }}</div>
          </button>
          <button
            type="button"
            class="watch-btn"
            :class="{ on: watchlist.isWatching('area', area.id) }"
            :title="
              watchlist.isWatching('area', area.id)
                ? t('watchlist.unwatch')
                : t('watchlist.watchArea')
            "
            @click.stop="toggleAreaWatch(area)"
          >
            {{
              watchlist.isWatching('area', area.id)
                ? t('watchlist.watching')
                : t('watchlist.watch')
            }}
          </button>
        </li>
      </ul>
    </div>

    <footer class="ar-foot gotham-mono">{{ t('areasPanel.hint') }}</footer>
  </aside>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAreasStore } from '@/stores/areas';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useWatchlistStore } from '@/stores/watchlist';
import { useI18n } from '@/composables/useI18n';
import { areaCentroid } from '@/utils/areaCentroid';
import { ensureAreaObject } from '@/api/objects';
import type { Area } from '@/types/geo';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useI18n();
const router = useRouter();
const store = useAreasStore();
const selectedObject = useSelectedObjectStore();
const watchlist = useWatchlistStore();

function centroid(area: Area) {
  return areaCentroid(area);
}

async function toggleAreaWatch(area: Area) {
  try {
    await watchlist.toggleArea(area.id, area.name);
  } catch {
    /* ignore */
  }
}

async function onPick(area: Area) {
  const c = areaCentroid(area);
  store.focusArea(area.id);
  if (!c) return;
  try {
    const res = await ensureAreaObject({
      id: area.id,
      name: area.name,
      type: area.type,
    });
    const objectId = res.data?.data?.id || '';
    if (objectId) {
      selectedObject.openById(objectId, {
        title: area.name,
        lat: c.lat,
        lng: c.lng,
      });
      return;
    }
  } catch {
    // fall through to fly-only
  }
  selectedObject.flyTo = { lat: c.lat, lng: c.lng };
}

function goManage() {
  void router.push('/areas');
}

async function refresh() {
  await store.fetchAreas();
}

watch(
  () => props.open,
  (on) => {
    if (on) {
      void refresh();
      void watchlist.refresh();
    }
  },
  { immediate: true }
);
</script>

<style scoped>
.areas-panel {
  position: absolute;
  top: 58px;
  right: 16px;
  z-index: 28;
  width: min(320px, calc(100vw - 48px));
  max-height: min(560px, calc(100vh - 96px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  color: #e8e2d2;
}

.ar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: #0c0e12;
  cursor: grab;
}

.ar-right {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.cnt {
  font-size: 10px;
  color: var(--gotham-accent);
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  padding: 0.2rem 0.4rem;
  cursor: pointer;
}

.ghost.manage {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.35);
}

.ghost:hover:not(:disabled) {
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

.ar-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.45rem;
}

.hint {
  padding: 0.75rem 0.35rem;
  font-size: 11px;
  color: #6a707a;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.area-item {
  display: flex;
  gap: 0.25rem;
  align-items: stretch;
}

.area-item .row {
  flex: 1;
  min-width: 0;
}

.watch-btn {
  flex-shrink: 0;
  width: 52px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(0, 0, 0, 0.25);
  color: #9aa3b2;
  font-size: 10px;
  cursor: pointer;
  padding: 0.2rem;
}

.watch-btn:hover,
.watch-btn.on {
  border-color: rgba(94, 200, 200, 0.5);
  color: #5ec8c8;
}

.row {
  width: 100%;
  text-align: left;
  padding: 0.5rem 0.55rem;
  border: 1px solid transparent;
  border-left: 2px solid rgba(196, 92, 74, 0.55);
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.02);
  color: inherit;
  cursor: default;
}

.row.geo {
  cursor: pointer;
}

.row.geo:hover {
  background: rgba(212, 160, 23, 0.08);
  border-color: rgba(212, 160, 23, 0.25);
  border-left-color: #d4a017;
}

.row-top {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}

.row-top strong {
  font-size: 12px;
  font-weight: 600;
}

.type {
  font-size: 10px;
  color: #6a707a;
  text-transform: uppercase;
}

.geo {
  margin-top: 0.25rem;
  font-size: 10px;
  color: #6a8a9e;
  display: flex;
  justify-content: space-between;
}

.goto {
  color: var(--gotham-accent);
}

.hint-inline {
  margin-top: 0.2rem;
  font-size: 10px;
  color: #5c5863;
}

.ar-foot {
  padding: 0.4rem 0.7rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
  font-size: 10px;
  color: #6a707a;
}
</style>
