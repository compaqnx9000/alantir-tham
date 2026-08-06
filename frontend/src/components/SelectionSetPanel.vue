<template>
  <aside
    v-if="selection.open"
    v-draggable-panel
    class="sel-panel"
    role="dialog"
    :aria-label="t('selection.title')"
  >
    <header class="sel-head">
      <div class="sel-title">
        <span class="gotham-label">{{ t('selection.title') }}</span>
        <strong>{{ selection.count }} {{ t('selection.objects') }}</strong>
      </div>
      <button type="button" class="close" :title="t('selection.close')" @click="selection.close()">
        ✕
      </button>
    </header>

    <div class="sel-body">
      <div v-if="!selection.items.length" class="muted">{{ t('selection.empty') }}</div>
      <ul v-else class="list">
        <li v-for="row in selection.items" :key="row.id">
          <button type="button" class="row-btn" @click="openOne(row)">
            <span class="rtype gotham-mono">{{ typeLabel(row.type) }}</span>
            <span class="rname">{{ row.name || '—' }}</span>
          </button>
          <button type="button" class="rm" @click="selection.remove(row.id)">✕</button>
        </li>
      </ul>
    </div>

    <footer class="sel-foot">
      <button type="button" class="ghost" :disabled="!selection.count || pinBusy" @click="pinAll">
        {{ pinBusy ? t('selection.pinning') : t('selection.pinAll') }}
      </button>
      <button type="button" class="ghost" @click="selection.clear()">{{ t('selection.clear') }}</button>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { OntologyObject } from '@/api/objects';
import { useSelectionSetStore } from '@/stores/selectionSet';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useInvestigationStore } from '@/stores/investigation';
import { useI18n } from '@/composables/useI18n';

const { t, locale } = useI18n();
const selection = useSelectionSetStore();
const selected = useSelectedObjectStore();
const investigation = useInvestigationStore();
const pinBusy = ref(false);

function typeLabel(type: string) {
  void locale.value;
  return t(`objectType.${type.toLowerCase()}`, type.toUpperCase());
}

function openOne(row: OntologyObject) {
  selected.openById(row.id, {
    title: row.name,
    lat: row.lat,
    lng: row.lng,
  });
}

async function pinAll() {
  if (!selection.items.length || pinBusy.value) return;
  pinBusy.value = true;
  try {
    await investigation.ensureActive();
    for (const row of selection.items) {
      await investigation.pin(row.id, noteFromSelectionRow(row));
    }
    investigation.open = true;
  } finally {
    pinBusy.value = false;
  }
}

function fmtDist(m: number) {
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m)} m`;
}

function noteFromSelectionRow(row: OntologyObject) {
  const dm = Number(row.props?.distanceMeters);
  if (!Number.isFinite(dm)) return undefined;
  const center = String(row.props?.geoCenterName || '').trim();
  const r = Number(row.props?.geoRadiusKm);
  if (center && Number.isFinite(r)) {
    return t('geoAnalysis.pinNote')
      .replace('{center}', center)
      .replace('{dist}', fmtDist(dm))
      .replace('{r}', String(r));
  }
  return t('geoAnalysis.pinNoteDist').replace('{dist}', fmtDist(dm));
}
</script>

<style scoped>
.sel-panel {
  position: absolute;
  top: 96px;
  right: 390px;
  z-index: 29;
  width: min(280px, calc(100vw - 40px));
  max-height: min(420px, calc(100vh - 120px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(0, 255, 157, 0.28);
  border-radius: 8px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

@media (max-width: 1100px) {
  .sel-panel {
    right: 16px;
  }
}

.sel-head {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem 0.75rem;
  background: #0c0e12;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.sel-title {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.sel-title strong {
  font-size: 13px;
  color: #e8e8e8;
}

.close {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: #7a8088;
  cursor: pointer;
}

.sel-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.5rem 0.6rem;
}

.muted {
  font-size: 11px;
  color: #6a707a;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.list li {
  display: flex;
  gap: 0.2rem;
}

.row-btn {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 0.45rem;
  align-items: center;
  padding: 0.35rem;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: #e8e2d2;
  cursor: pointer;
  text-align: left;
}

.row-btn:hover {
  border-color: rgba(0, 255, 157, 0.35);
  background: rgba(0, 255, 157, 0.06);
}

.rtype {
  font-size: 9px;
  color: #00ff9d;
  text-transform: uppercase;
  min-width: 2.5em;
  width: auto;
  flex-shrink: 0;
}

.rname {
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rm {
  width: 24px;
  border: none;
  background: transparent;
  color: #5a6068;
  cursor: pointer;
}

.sel-foot {
  display: flex;
  gap: 0.35rem;
  padding: 0.45rem 0.6rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
}

.ghost {
  flex: 1;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.3rem;
  cursor: pointer;
}

.ghost:hover:not(:disabled) {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.4);
}
</style>
