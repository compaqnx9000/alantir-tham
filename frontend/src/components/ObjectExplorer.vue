<template>
  <aside
    v-if="open"
    v-draggable-panel
    class="explorer"
    role="dialog"
    :aria-label="t('explorer.title')"
    :style="panelStyle"
  >
    <header class="ex-head">
      <span class="gotham-label">{{ t('explorer.title') }}</span>
      <button type="button" class="close" :title="t('explorer.close')" @click="emit('close')">
        ✕
      </button>
    </header>

    <div class="ex-body">
      <input
        v-model="query"
        type="search"
        class="search"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('explorer.searchPlaceholder')"
        @keydown.enter.prevent="reload"
      />

      <div v-if="selectionMode" class="bbox-bar sel">
        <span class="gotham-mono">{{ t('explorer.selectionOn').replace('{n}', String(selectionSet.count)) }}</span>
        <button type="button" class="linkish" @click="clearSelection">{{ t('explorer.clearSelection') }}</button>
      </div>
      <div v-else-if="bboxActive" class="bbox-bar">
        <span class="gotham-mono">{{ t('explorer.bboxOn') }}</span>
        <button type="button" class="linkish" @click="clearBBox">{{ t('explorer.clearBBox') }}</button>
      </div>

      <div class="hist">
        <div class="hist-label">{{ t('explorer.histogram') }}</div>
        <div v-if="loading && !facetTypes.length" class="hint">{{ t('explorer.loading') }}</div>
        <div v-else-if="!facetTypes.length" class="hint">{{ t('explorer.empty') }}</div>
        <button
          v-for="f in facetTypes"
          :key="'t-' + f.type"
          type="button"
          class="hist-row"
          :class="{ active: typeFilter === f.type }"
          @click="setType(typeFilter === f.type ? '' : f.type)"
        >
          <span class="hist-type">{{ typeLabel(f.type) }}</span>
          <span class="hist-bar-track">
            <i class="hist-bar" :style="{ width: barWidth(f.count, maxTypeFacet) }" />
          </span>
          <span class="hist-count gotham-mono">{{ f.count }}</span>
        </button>
      </div>

      <div v-if="facetStatuses.length" class="hist severity">
        <div class="hist-label">{{ t('explorer.severityHistogram') }}</div>
        <button
          v-for="f in facetStatuses"
          :key="'s-' + f.status"
          type="button"
          class="hist-row"
          :class="{ active: statusFilter === f.status }"
          @click="setStatus(statusFilter === f.status ? '' : f.status)"
        >
          <span class="hist-type">{{ statusLabel(f.status) }}</span>
          <span class="hist-bar-track">
            <i class="hist-bar sev" :style="{ width: barWidth(f.count, maxStatusFacet) }" />
          </span>
          <span class="hist-count gotham-mono">{{ f.count }}</span>
        </button>
      </div>

      <div class="types">
        <button
          v-for="tp in types"
          :key="tp || 'all'"
          type="button"
          class="type-btn"
          :class="{ active: typeFilter === tp }"
          @click="setType(tp)"
        >
          {{ tp ? typeLabel(tp) : t('explorer.all') }}
        </button>
      </div>

      <div v-if="loading" class="hint">{{ t('explorer.loading') }}</div>
      <div v-else-if="error" class="hint err">{{ error }}</div>
      <div v-else-if="!rows.length" class="hint">{{ t('explorer.empty') }}</div>
      <ul v-else class="list">
        <li v-for="row in rows" :key="row.id">
          <button type="button" class="row-btn" @click="pick(row)">
            <span class="rtype gotham-mono">{{ typeLabel(row.type) }}</span>
            <span class="rname">{{ row.name || '—' }}</span>
            <span class="rmeta gotham-mono">{{ metaLine(row) }}</span>
          </button>
          <button
            v-if="selectionMode"
            type="button"
            class="rm"
            :title="t('explorer.removeFromSelection')"
            @click="selectionSet.remove(row.id)"
          >
            ✕
          </button>
        </li>
      </ul>
    </div>

    <footer class="ex-foot">
      <div class="foot-col">
        <div class="foot-actions">
          <button type="button" class="ghost" :disabled="loading" @click="reload">
            {{ t('explorer.refresh') }}
          </button>
          <template v-if="selectionMode">
            <button
              type="button"
              class="ghost accent"
              :disabled="!selectionSet.count || pinBusy"
              :title="t('explorer.pinAllHint')"
              @click="pinAll"
            >
              {{ pinBusy ? t('selection.pinning') : t('selection.pinAll') }}
            </button>
            <button
              type="button"
              class="ghost"
              :disabled="!selectionSet.count || taskBusy"
              :title="t('explorer.taskAllHint')"
              @click="createTasksForSelection"
            >
              {{ taskBusy ? t('explorer.tasking') : t('explorer.taskAll') }}
            </button>
            <button
              type="button"
              class="ghost link"
              :disabled="!selectionSet.count || linkBusy"
              :title="t('explorer.linkMenuHint')"
              @click="linkMenuOpen = !linkMenuOpen"
            >
              {{ linkBusy ? t('explorer.linking') : t('explorer.linkBatch') }}
            </button>
            <button
              type="button"
              class="ghost warn"
              :disabled="!selectionSet.count || mergeBusy || selectionSet.count < 2"
              :title="t('explorer.dupScanHint')"
              @click="scanDuplicates"
            >
              {{ mergeBusy ? t('explorer.dupScanning') : t('explorer.dupScan') }}
            </button>
          </template>
        </div>
        <div v-if="selectionMode && linkMenuOpen" class="link-menu">
          <button type="button" class="link-opt" :disabled="linkBusy" @click="seedLinks">
            {{ t('explorer.linkSeed') }}
          </button>
          <button
            type="button"
            class="link-opt"
            :disabled="linkBusy || selectionSet.count < 2"
            @click="linkRelated"
          >
            {{ t('explorer.linkRelated') }}
          </button>
          <button
            type="button"
            class="link-opt"
            :disabled="linkBusy || selectionSet.count < 2"
            @click="linkNear"
          >
            {{ t('explorer.linkNear') }}
          </button>
        </div>
        <div v-if="dupPanelOpen" class="dup-panel">
          <div class="dup-head">
            <span>{{
              dupPairs.length
                ? t('explorer.dupFound').replace('{n}', String(dupPairs.length))
                : t('explorer.dupNone')
            }}</span>
            <button type="button" class="linkish" @click="closeDupPanel">{{ t('explorer.dupDismiss') }}</button>
          </div>
          <div class="dup-winner">
            <label class="dup-label">{{ t('explorer.dupWinner') }}</label>
            <select v-model="mergeWinnerId" class="dup-select">
              <option v-for="row in selectionSet.items" :key="row.id" :value="row.id">
                {{ typeLabel(row.type) }} · {{ row.name || row.id.slice(0, 8) }}
              </option>
            </select>
          </div>
          <ul v-if="dupPairs.length" class="dup-list">
            <li v-for="p in dupPairs" :key="p.key">
              <button type="button" class="dup-pair" @click="pick(p.a)">
                <span class="dname">{{ p.a.name || p.a.id.slice(0, 8) }}</span>
                <span class="dmeta gotham-mono">≈ {{ p.score.toFixed(2) }} · {{ reasonLabel(p.reason) }}</span>
                <span class="dname">{{ p.b.name || p.b.id.slice(0, 8) }}</span>
              </button>
              <div class="dup-acts">
                <button type="button" class="mini" :disabled="mergeBusy" @click="sameAsPair(p)">
                  {{ t('explorer.dupSameAs') }}
                </button>
                <button type="button" class="mini danger" :disabled="mergeBusy" @click="askMergePair(p)">
                  {{ t('explorer.dupMerge') }}
                </button>
                <button
                  type="button"
                  class="mini"
                  :disabled="mergeBusy"
                  :title="t('object.dupDismissHint')"
                  @click="dismissDupPair(p)"
                >
                  {{ t('object.dupDismiss') }}
                </button>
              </div>
            </li>
          </ul>
          <button
            type="button"
            class="ghost warn wide"
            :disabled="mergeBusy || !mergeWinnerId || sameTypePeers.length < 1"
            :title="t('explorer.mergeSameTypeHint')"
            @click="askMergeSameType"
          >
            {{ t('explorer.mergeSameType').replace('{n}', String(sameTypePeers.length)) }}
          </button>
        </div>
        <p v-if="actionMsg" class="action-msg" :class="{ err: actionErr }">{{ actionMsg }}</p>
      </div>
      <span class="count gotham-mono">{{ rows.length }}{{ selectionMode ? ` / ${selectionSet.count}` : '' }}</span>
    </footer>

    <ConfirmDialog
      :open="mergeConfirmOpen"
      :title="t('object.mergeTitle')"
      :message="mergeConfirmMsg"
      :confirm-label="t('object.mergeConfirm')"
      :cancel-label="t('object.mergeCancel')"
      @confirm="confirmMerge"
      @cancel="cancelMerge"
    />
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  findObjectDuplicates,
  dismissObjectDuplicate,
  linkObjectsAmong,
  linkSameAs,
  mergeObjects,
  searchObjects,
  seedObjectLinksBatch,
  type OntologyObject,
} from '@/api/objects';
import { createTask, listSopTemplates } from '@/api/tasks';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useSelectionSetStore } from '@/stores/selectionSet';
import { useAreasStore } from '@/stores/areas';
import { useGeoAnalysisStore } from '@/stores/geoAnalysis';
import { ontologyAreaId } from '@/utils/ontologyArea';
import { useInvestigationStore } from '@/stores/investigation';
import { useTasksUiStore } from '@/stores/tasksUi';
import { useI18n } from '@/composables/useI18n';
import { dismissDuplicatePair, isDuplicateDismissed } from '@/utils/duplicateDismissals';

const props = defineProps<{ open: boolean; overlaysOpen?: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t, locale } = useI18n();
const selected = useSelectedObjectStore();
const selectionSet = useSelectionSetStore();
const investigation = useInvestigationStore();
const areas = useAreasStore();
const geo = useGeoAnalysisStore();
const tasksUi = useTasksUiStore();

function typeLabel(type: string) {
  void locale.value;
  return t(`objectType.${type.toLowerCase()}`, type.toUpperCase());
}

function statusLabel(status: string) {
  void locale.value;
  const key = `explorer.status.${status.toLowerCase()}`;
  const labeled = t(key, '');
  return labeled || status.toUpperCase();
}

function reasonLabel(reason: string) {
  void locale.value;
  const map: Record<string, string> = {
    same_name: t('object.dupReasonSameName'),
    similar_name: t('object.dupReasonSimilarName'),
    near_location: t('object.dupReasonNear'),
    same_identity: t('object.dupReasonSameIdentity'),
  };
  return map[reason] || reason;
}

/** Severity/status key used for the second histogram. */
function severityKey(row: OntologyObject): string {
  const p = row.props || {};
  const raw = p.severity ?? p.level ?? row.status;
  if (raw == null || raw === '') return 'unknown';
  return String(raw);
}

function buildLocalFacets(items: OntologyObject[]) {
  const types = new Map<string, number>();
  const statuses = new Map<string, number>();
  for (const r of items) {
    const tp = r.type || 'unknown';
    types.set(tp, (types.get(tp) || 0) + 1);
    const sk = severityKey(r);
    statuses.set(sk, (statuses.get(sk) || 0) + 1);
  }
  const sortDesc = (a: { count: number }, b: { count: number }) => b.count - a.count;
  return {
    types: [...types.entries()]
      .map(([type, count]) => ({ type, count }))
      .sort(sortDesc),
    statuses: [...statuses.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort(sortDesc),
  };
}

function filterLocal(items: OntologyObject[]) {
  const q = query.value.trim().toLowerCase();
  return items.filter((r) => {
    if (typeFilter.value && r.type !== typeFilter.value) return false;
    if (statusFilter.value && severityKey(r) !== statusFilter.value) return false;
    if (q) {
      const hay = `${r.name || ''} ${r.props?.mmsi || ''} ${r.props?.icao24 || ''} ${r.props?.noradId || ''} ${r.id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

const OVERLAYS_PANEL_WIDTH_PX = 490;
/** Match GlobeView `.hud-chip` (32px) so explorer sits flush beside the tool rail. */
const CHIP_WIDTH_PX = 32;
const EDGE_LEFT_PX = 16;
const GAP_PX = 8;

const leftCss = ref(EDGE_LEFT_PX);

function syncPanelLeft() {
  const dpr = window.devicePixelRatio || 1;
  if (props.overlaysOpen) {
    leftCss.value = EDGE_LEFT_PX + Math.round(OVERLAYS_PANEL_WIDTH_PX / dpr) + GAP_PX;
  } else {
    leftCss.value = EDGE_LEFT_PX + CHIP_WIDTH_PX + GAP_PX;
  }
}

const panelStyle = computed(() => ({ left: `${leftCss.value}px` }));

onMounted(() => {
  syncPanelLeft();
  window.addEventListener('resize', syncPanelLeft);
});

onUnmounted(() => {
  window.removeEventListener('resize', syncPanelLeft);
});

watch(
  () => props.overlaysOpen,
  () => syncPanelLeft(),
  { immediate: true }
);

const types = ['', 'vessel', 'aircraft', 'satellite', 'facility', 'event', 'area'] as const;
const typeFilter = ref('');
const statusFilter = ref('');
const query = ref('');
const rows = ref<OntologyObject[]>([]);
const facetTypes = ref<{ type: string; count: number }[]>([]);
const facetStatuses = ref<{ status: string; count: number }[]>([]);
const loading = ref(false);
const error = ref('');
const pinBusy = ref(false);
const taskBusy = ref(false);
const linkBusy = ref(false);
const mergeBusy = ref(false);
const linkMenuOpen = ref(false);
const actionMsg = ref('');
const actionErr = ref(false);
const localBBox = ref<{ west: number; south: number; east: number; north: number } | null>(null);
let seq = 0;
let debounceTimer: number | undefined;
let actionTimer: number | undefined;

interface DupPair {
  key: string;
  a: OntologyObject;
  b: OntologyObject;
  score: number;
  reason: string;
}

const dupPairs = ref<DupPair[]>([]);
const dupPanelOpen = ref(false);
const mergeWinnerId = ref('');
const mergeConfirmOpen = ref(false);
const mergePending = ref<{ winnerId: string; loserIds: string[]; label: string } | null>(null);

const selectionMode = computed(() => selectionSet.items.length > 0);
const bboxActive = computed(() => Boolean(localBBox.value || selectionSet.bbox));

const maxTypeFacet = computed(() =>
  facetTypes.value.reduce((m, f) => Math.max(m, f.count), 0) || 1
);
const maxStatusFacet = computed(() =>
  facetStatuses.value.reduce((m, f) => Math.max(m, f.count), 0) || 1
);

const winnerRow = computed(
  () => selectionSet.items.find((r) => r.id === mergeWinnerId.value) || selectionSet.items[0] || null
);

const sameTypePeers = computed(() => {
  const w = winnerRow.value;
  if (!w) return [] as OntologyObject[];
  return selectionSet.items.filter((r) => r.id !== w.id && r.type === w.type);
});

const mergeConfirmMsg = computed(() => {
  void locale.value;
  const pending = mergePending.value;
  if (!pending) return '';
  return t('explorer.mergeConfirmMsg')
    .replace('{winner}', pending.label)
    .replace('{n}', String(pending.loserIds.length));
});

function flash(msg: string, err = false) {
  actionMsg.value = msg;
  actionErr.value = err;
  if (actionTimer != null) window.clearTimeout(actionTimer);
  actionTimer = window.setTimeout(() => {
    actionMsg.value = '';
    actionErr.value = false;
    actionTimer = undefined;
  }, 4200);
}

function barWidth(count: number, max: number) {
  return `${Math.max(6, Math.round((count / max) * 100))}%`;
}

function metaLine(row: OntologyObject) {
  const sev = row.props?.severity ?? row.props?.level;
  if (sev != null && sev !== '') return `L${sev}`;
  const mmsi = row.props?.mmsi;
  if (mmsi) return `MMSI ${mmsi}`;
  const icao = row.props?.icao24;
  if (icao) return `ICAO ${String(icao).toUpperCase()}`;
  const norad = row.props?.noradId;
  if (norad) return `NORAD ${norad}`;
  if (row.props?.kind) return String(row.props.kind);
  if (row.lat != null && row.lng != null) {
    return `${row.lat.toFixed(2)}, ${row.lng.toFixed(2)}`;
  }
  return row.id.slice(0, 8);
}

function setType(tp: string) {
  typeFilter.value = tp;
  void reload();
}

function setStatus(st: string) {
  statusFilter.value = st;
  void reload();
}

function clearBBox() {
  localBBox.value = null;
  selectionSet.bbox = null;
  void reload();
}

function clearSelection() {
  localBBox.value = null;
  typeFilter.value = '';
  statusFilter.value = '';
  selectionSet.clear();
  dupPairs.value = [];
  dupPanelOpen.value = false;
  linkMenuOpen.value = false;
  // Selection often mirrors geo proximity results — clear globe markers + ring too.
  geo.clearAll();
  void reload();
}

function closeDupPanel() {
  dupPairs.value = [];
  dupPanelOpen.value = false;
}

async function reload() {
  const my = ++seq;
  loading.value = true;
  error.value = '';
  try {
    if (selectionMode.value) {
      const all = selectionSet.items.slice();
      const facets = buildLocalFacets(all);
      if (my !== seq) return;
      facetTypes.value = facets.types;
      facetStatuses.value = facets.statuses;
      rows.value = filterLocal(all);
      if (!mergeWinnerId.value || !selectionSet.ids.has(mergeWinnerId.value)) {
        mergeWinnerId.value = all[0]?.id || '';
      }
      return;
    }

    const box = localBBox.value || selectionSet.bbox || undefined;
    const res = await searchObjects({
      q: query.value.trim() || undefined,
      type: typeFilter.value || undefined,
      limit: box ? 80 : 40,
      ...(box || {}),
    });
    if (my !== seq) return;
    let list = res.data?.data || [];
    facetTypes.value = res.data?.facets?.types || [];
    facetStatuses.value = res.data?.facets?.statuses || [];
    if (statusFilter.value) {
      list = list.filter((r) => severityKey(r) === statusFilter.value);
    }
    rows.value = list;
  } catch (e: any) {
    if (my !== seq) return;
    rows.value = [];
    facetTypes.value = [];
    facetStatuses.value = [];
    error.value = e?.response?.data?.message || e?.message || t('explorer.failed');
  } finally {
    if (my === seq) loading.value = false;
  }
}

async function pick(row: OntologyObject) {
  selected.openById(row.id, {
    title: row.name,
    lat: row.lat,
    lng: row.lng,
  });
  if (row.type !== 'area') return;
  try {
    await areas.ensureLoaded();
    if (!areas.areas.length) await areas.fetchAreas();
  } catch (err) {
    console.warn('[explorer] load areas for focus failed', err);
  }
  let areaId = ontologyAreaId(row);
  if (!areaId && row.name) {
    const byName = areas.areas.find(
      (a) => a.name.toLowerCase() === String(row.name).toLowerCase()
    );
    areaId = byName?.id || null;
  }
  if (areaId) areas.focusArea(areaId);
}

async function pinAll() {
  if (!selectionSet.items.length || pinBusy.value) return;
  pinBusy.value = true;
  try {
    await investigation.ensureActive();
    let n = 0;
    for (const row of selectionSet.items) {
      const ok = await investigation.pin(row.id, noteFromSelectionRow(row));
      if (ok) n += 1;
    }
    investigation.open = true;
    flash(t('explorer.pinOk').replace('{n}', String(n)));
  } catch (e: any) {
    flash(e?.message || t('explorer.pinFail'), true);
  } finally {
    pinBusy.value = false;
  }
}

async function createTasksForSelection() {
  if (!selectionSet.items.length || taskBusy.value) return;
  taskBusy.value = true;
  try {
    await investigation.ensureActive();
    let sopId = '';
    try {
      const res = await listSopTemplates();
      const tpls = res.data?.data || [];
      sopId = (tpls.find((x) => x.isDefault) || tpls[0])?.id || '';
    } catch {
      /* optional */
    }
    let n = 0;
    const rows = selectionSet.items.slice(0, 25);
    for (const row of rows) {
      await createTask({
        title: `Review ${row.type}: ${row.name || row.id.slice(0, 8)}`,
        objectId: row.id,
        investigationId: investigation.active?.id || undefined,
        notes: 'Batch-created from Object Explorer',
        sopTemplateId: sopId || undefined,
      });
      n += 1;
    }
    tasksUi.openPanel();
    void tasksUi.refresh();
    flash(t('explorer.taskOk').replace('{n}', String(n)));
  } catch (e: any) {
    flash(e?.response?.data?.message || e?.message || t('explorer.taskFail'), true);
  } finally {
    taskBusy.value = false;
  }
}

async function seedLinks() {
  if (!selectionSet.items.length || linkBusy.value) return;
  linkBusy.value = true;
  linkMenuOpen.value = false;
  try {
    const ids = selectionSet.items.map((r) => r.id);
    const res = await seedObjectLinksBatch(ids, 20);
    const n = res.data?.data?.totalCreated ?? 0;
    flash(t('explorer.linkSeedOk').replace('{n}', String(n)));
  } catch (e: any) {
    flash(e?.response?.data?.message || e?.message || t('explorer.linkFail'), true);
  } finally {
    linkBusy.value = false;
  }
}

async function linkRelated() {
  await runBatchLink('related');
}

async function linkNear() {
  await runBatchLink('near');
}

async function runBatchLink(relType: string) {
  if (selectionSet.count < 2 || linkBusy.value) return;
  linkBusy.value = true;
  linkMenuOpen.value = false;
  try {
    const ids = selectionSet.items.map((r) => r.id);
    const res = await linkObjectsAmong(ids, relType);
    const n = res.data?.data?.created ?? 0;
    flash(
      t('explorer.linkOk')
        .replace('{n}', String(n))
        .replace('{rel}', t(`object.rel.${relType}`, relType))
    );
  } catch (e: any) {
    flash(e?.response?.data?.message || e?.message || t('explorer.linkFail'), true);
  } finally {
    linkBusy.value = false;
  }
}

async function scanDuplicates() {
  if (selectionSet.count < 2 || mergeBusy.value) return;
  mergeBusy.value = true;
  linkMenuOpen.value = false;
  try {
    const items = selectionSet.items.slice(0, 30);
    const idSet = new Set(items.map((i) => i.id));
    const byId = new Map(items.map((i) => [i.id, i]));
    const found = new Map<string, DupPair>();
    for (const item of items) {
      try {
        const res = await findObjectDuplicates(item.id, 40);
        for (const d of res.data?.data || []) {
          if (!idSet.has(d.id) || d.id === item.id) continue;
          if (isDuplicateDismissed(item.id, d.id)) continue;
          const key = [item.id, d.id].sort().join('|');
          if (found.has(key)) continue;
          const peer = byId.get(d.id);
          if (!peer) continue;
          found.set(key, {
            key,
            a: item,
            b: peer,
            score: Number(d.score) || 0,
            reason: d.reason || 'unknown',
          });
        }
      } catch {
        // continue other ids
      }
    }
    dupPairs.value = [...found.values()].sort((a, b) => b.score - a.score);
    if (!mergeWinnerId.value) mergeWinnerId.value = items[0]?.id || '';
    dupPanelOpen.value = true;
    if (!dupPairs.value.length) {
      flash(t('explorer.dupNone'));
    } else {
      flash(t('explorer.dupFound').replace('{n}', String(dupPairs.value.length)));
    }
  } finally {
    mergeBusy.value = false;
  }
}

async function sameAsPair(p: DupPair) {
  if (mergeBusy.value) return;
  mergeBusy.value = true;
  try {
    await linkSameAs(p.a.id, p.b.id);
    dupPairs.value = dupPairs.value.filter((x) => x.key !== p.key);
    flash(t('object.sameAsOk'));
  } catch (e: any) {
    flash(e?.response?.data?.message || e?.message || t('object.sameAsFail'), true);
  } finally {
    mergeBusy.value = false;
  }
}

async function dismissDupPair(p: DupPair) {
  dismissDuplicatePair(p.a.id, p.b.id);
  dupPairs.value = dupPairs.value.filter((x) => x.key !== p.key);
  flash(t('object.dupDismissOk'));
  try {
    await dismissObjectDuplicate(p.a.id, p.b.id);
  } catch {
    /* local dismiss still applies */
  }
}

function askMergePair(p: DupPair) {
  const winnerId = mergeWinnerId.value || p.a.id;
  const loserId = winnerId === p.a.id ? p.b.id : winnerId === p.b.id ? p.a.id : p.b.id;
  const winner = selectionSet.items.find((r) => r.id === winnerId) || p.a;
  mergePending.value = {
    winnerId,
    loserIds: [loserId],
    label: winner.name || winner.id.slice(0, 8),
  };
  mergeConfirmOpen.value = true;
}

function askMergeSameType() {
  const w = winnerRow.value;
  const peers = sameTypePeers.value;
  if (!w || !peers.length) return;
  mergePending.value = {
    winnerId: w.id,
    loserIds: peers.map((p) => p.id),
    label: w.name || w.id.slice(0, 8),
  };
  mergeConfirmOpen.value = true;
}

function cancelMerge() {
  mergeConfirmOpen.value = false;
  mergePending.value = null;
}

async function confirmMerge() {
  const pending = mergePending.value;
  mergeConfirmOpen.value = false;
  mergePending.value = null;
  if (!pending?.winnerId || !pending.loserIds.length || mergeBusy.value) return;
  mergeBusy.value = true;
  let moved = 0;
  let merged = 0;
  let aliasConflicts = 0;
  try {
    for (const loserId of pending.loserIds) {
      if (loserId === pending.winnerId) continue;
      try {
        const res = await mergeObjects(pending.winnerId, loserId);
        const m = res.data?.data?.moved;
        if (m) {
          moved +=
            (m.aliases || 0) +
            (m.observations || 0) +
            (m.links || 0) +
            (m.tasks || 0) +
            (m.pins || 0);
          aliasConflicts += m.aliasConflicts || 0;
        }
        merged += 1;
        selectionSet.remove(loserId);
      } catch (e: any) {
        flash(e?.response?.data?.message || e?.message || t('object.mergeFail'), true);
      }
    }
    dupPairs.value = dupPairs.value.filter(
      (p) => !pending.loserIds.includes(p.a.id) && !pending.loserIds.includes(p.b.id)
    );
    if (merged) {
      let msg = t('explorer.mergeOk').replace('{n}', String(merged)).replace('{m}', String(moved));
      if (aliasConflicts) {
        msg += ` · ${t('object.mergeAliasConflicts').replace('{n}', String(aliasConflicts))}`;
      }
      flash(msg);
      selected.openById(pending.winnerId);
      void reload();
    }
  } finally {
    mergeBusy.value = false;
  }
}

function fmtDistMeters(m: number) {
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
      .replace('{dist}', fmtDistMeters(dm))
      .replace('{r}', String(r));
  }
  return t('geoAnalysis.pinNoteDist').replace('{dist}', fmtDistMeters(dm));
}

watch(query, () => {
  if (debounceTimer != null) window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    debounceTimer = undefined;
    void reload();
  }, 320);
});

watch(
  () => props.open,
  (on) => {
    if (on) void reload();
  },
  { immediate: true }
);

watch(
  () => selectionSet.revision,
  () => {
    if (!props.open) return;
    if (selectionSet.bbox) localBBox.value = { ...selectionSet.bbox };
    typeFilter.value = '';
    statusFilter.value = '';
    dupPairs.value = [];
    dupPanelOpen.value = false;
    linkMenuOpen.value = false;
    void reload();
  }
);

watch(
  () => selectionSet.items.length,
  () => {
    if (props.open && selectionMode.value) void reload();
    if (!selectionMode.value) {
      dupPairs.value = [];
      dupPanelOpen.value = false;
      linkMenuOpen.value = false;
    }
  }
);

watch(
  () => selectionSet.bbox,
  (box) => {
    if (box && props.open && !selectionMode.value) {
      localBBox.value = { ...box };
      void reload();
    }
  }
);
</script>

<style scoped>
.explorer {
  position: absolute;
  top: 12px;
  left: 136px;
  z-index: 27;
  width: min(320px, calc(100vw - 100px));
  max-height: min(640px, calc(100vh - 100px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

.ex-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem 0.75rem;
  background: #0c0e12;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.close {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: #7a8088;
  cursor: pointer;
}

.close:hover {
  color: #e8e8e8;
}

.ex-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.65rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.search {
  width: 100%;
  box-sizing: border-box;
  padding: 0.45rem 0.55rem;
  background: #161920;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 2px;
  color: #e8e2d2;
  font-size: 12px;
}

.search::placeholder {
  color: #5a6068;
}

.bbox-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  font-size: 10px;
  color: #00ff9d;
  letter-spacing: 0.04em;
}

.bbox-bar.sel {
  color: #67e8f9;
}

.linkish {
  border: none;
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  cursor: pointer;
  text-decoration: underline;
}

.linkish:hover {
  color: #d4a017;
}

.hist {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.hist.severity {
  border-bottom-color: rgba(212, 160, 23, 0.2);
}

.hist-label {
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #67e8f9;
  margin-bottom: 0.15rem;
}

.hist.severity .hist-label {
  color: #d4a017;
}

.hist-row {
  display: grid;
  grid-template-columns: 64px 1fr 36px;
  align-items: center;
  gap: 0.35rem;
  padding: 0.18rem 0.2rem;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: #c8c8c8;
  cursor: pointer;
  text-align: left;
}

.hist-row:hover,
.hist-row.active {
  border-color: rgba(0, 255, 157, 0.35);
  background: rgba(0, 255, 157, 0.05);
}

.hist.severity .hist-row:hover,
.hist.severity .hist-row.active {
  border-color: rgba(212, 160, 23, 0.4);
  background: rgba(212, 160, 23, 0.06);
}

.hist-type {
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #8b8790;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hist-row.active .hist-type {
  color: #00ff9d;
}

.hist.severity .hist-row.active .hist-type {
  color: #d4a017;
}

.hist-bar-track {
  height: 6px;
  background: rgba(255, 255, 255, 0.06);
  border-radius: 2px;
  overflow: hidden;
}

.hist-bar {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, rgba(0, 255, 157, 0.35), rgba(0, 255, 157, 0.85));
}

.hist-bar.sev {
  background: linear-gradient(90deg, rgba(212, 160, 23, 0.35), rgba(212, 160, 23, 0.9));
}

.hist-count {
  font-size: 10px;
  color: #6a707a;
  text-align: right;
}

.types {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.type-btn {
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.06em;
  padding: 0.22rem 0.4rem;
  cursor: pointer;
  border-radius: 2px;
}

.type-btn.active,
.type-btn:hover {
  color: #d4a017;
  border-color: rgba(212, 160, 23, 0.4);
}

.hint {
  font-size: 11px;
  color: #6a707a;
}

.hint.err {
  color: #c45c4a;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.list li {
  display: flex;
  gap: 0.15rem;
  align-items: stretch;
}

.row-btn {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: 70px 1fr;
  grid-template-rows: auto auto;
  column-gap: 0.5rem;
  row-gap: 0.08rem;
  padding: 0.4rem 0.35rem;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: #e8e2d2;
  text-align: left;
  cursor: pointer;
}

.row-btn:hover {
  background: rgba(212, 160, 23, 0.08);
  border-color: rgba(212, 160, 23, 0.25);
}

.rtype {
  grid-row: 1 / span 2;
  align-self: center;
  font-size: 10px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #d4a017;
}

.rname {
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rmeta {
  font-size: 10px;
  color: #6a707a;
}

.rm {
  width: 24px;
  flex-shrink: 0;
  border: none;
  background: transparent;
  color: #5a6068;
  cursor: pointer;
}

.rm:hover {
  color: #c45c4a;
}

.ex-foot {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.45rem 0.75rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
}

.foot-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.foot-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 11px;
  padding: 0.25rem 0.45rem;
  cursor: pointer;
}

.ghost:hover:not(:disabled) {
  color: #d4a017;
  border-color: rgba(212, 160, 23, 0.4);
}

.ghost:disabled {
  opacity: 0.45;
  cursor: default;
}

.ghost.accent:hover:not(:disabled) {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.4);
}

.ghost.link:hover:not(:disabled) {
  color: #67e8f9;
  border-color: rgba(103, 232, 249, 0.45);
}

.ghost.warn:hover:not(:disabled) {
  color: #e07a5f;
  border-color: rgba(224, 122, 95, 0.45);
}

.ghost.wide {
  width: 100%;
  text-align: center;
}

.link-menu {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.link-opt {
  border: 1px solid rgba(103, 232, 249, 0.25);
  background: rgba(103, 232, 249, 0.06);
  color: #9fdce6;
  font-size: 10px;
  letter-spacing: 0.04em;
  padding: 0.2rem 0.4rem;
  cursor: pointer;
}

.link-opt:hover:not(:disabled) {
  border-color: rgba(103, 232, 249, 0.5);
  color: #e8f8fb;
}

.dup-panel {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.4rem 0.35rem;
  border: 1px solid rgba(224, 122, 95, 0.25);
  background: rgba(224, 122, 95, 0.05);
  border-radius: 2px;
  max-height: 220px;
  overflow: auto;
}

.dup-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 10px;
  letter-spacing: 0.06em;
  color: #e07a5f;
}

.dup-winner {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.dup-label {
  font-size: 9px;
  letter-spacing: 0.08em;
  color: #8b8790;
  text-transform: uppercase;
}

.dup-select {
  width: 100%;
  box-sizing: border-box;
  padding: 0.25rem 0.35rem;
  background: #161920;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #e8e2d2;
  font-size: 11px;
}

.dup-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.dup-list li {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding-bottom: 0.3rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.dup-pair {
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
  border: none;
  background: transparent;
  color: #e8e2d2;
  text-align: left;
  cursor: pointer;
  padding: 0;
}

.dup-pair:hover .dname {
  color: #d4a017;
}

.dname {
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dmeta {
  font-size: 9px;
  color: #6a707a;
}

.dup-acts {
  display: flex;
  gap: 0.3rem;
}

.mini {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  padding: 0.15rem 0.35rem;
  cursor: pointer;
}

.mini:hover:not(:disabled) {
  color: #67e8f9;
  border-color: rgba(103, 232, 249, 0.4);
}

.mini.danger:hover:not(:disabled) {
  color: #e07a5f;
  border-color: rgba(224, 122, 95, 0.45);
}

.action-msg {
  margin: 0;
  font-size: 10px;
  color: #00ff9d;
}

.action-msg.err {
  color: #e07a5f;
}

.count {
  font-size: 10px;
  color: #6a707a;
  white-space: nowrap;
  padding-top: 0.2rem;
}
</style>
