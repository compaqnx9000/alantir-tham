<template>
  <WorkspacePage eyebrow="GRAPH" :title="t('page.graph')">
    <template #actions>
      <span class="gotham-label">{{ t('graph.source') }}</span>
      <div class="tabs">
        <button
          v-for="s in sources"
          :key="s"
          type="button"
          class="tab"
          :class="{ active: store.source === s }"
          @click="switchSource(s)"
        >
          {{ t(`graph.source.${s}`) }}
        </button>
      </div>
      <span class="gotham-label">{{ t('graph.filterRel') }}</span>
      <div class="tabs rel-tabs">
        <button
          v-for="rel in relChipList"
          :key="rel"
          type="button"
          class="tab rel"
          :class="{ active: store.relTypes.includes(rel), [relClass(rel)]: true }"
          @click="onToggleRel(rel)"
        >
          {{ relLabel(rel) }}
        </button>
      </div>
      <span class="gotham-label">{{ t('graph.depth') }}</span>
      <div class="tabs">
        <button
          v-for="d in [1, 2, 3]"
          :key="d"
          type="button"
          class="tab"
          :class="{ active: graphDepth === d }"
          :disabled="!queryObjectId && !store.centerId"
          @click="setDepth(d)"
        >
          {{ d }}
        </button>
      </div>
      <button type="button" class="reload" @click="load">{{ t('graph.reload') }}</button>
    </template>

    <div v-if="error" class="error-banner">
      <span class="gotham-label">{{ t('graph.error') }}</span>
      <p>{{ error }}</p>
      <button type="button" @click="load">{{ t('graph.retry') }}</button>
    </div>

    <div v-if="centerBanner" class="center-banner">
      <span class="gotham-mono">{{ centerBanner }}</span>
      <button
        type="button"
        class="clear-center"
        :title="t('graph.clearCenter')"
        @click="clearCenter"
      >
        {{ t('graph.clearCenter') }}
      </button>
    </div>

    <div class="workspace">
      <div class="cy-wrap">
        <div ref="cyRef" class="cy-container"></div>
        <div v-if="showEmptyHint" class="empty-hint">
          <p>{{ t('graph.emptyLinks') }}</p>
        </div>
      </div>
      <aside class="detail" v-if="store.context || selected">
        <p class="gotham-label">{{ t('graph.context') }}</p>
        <h3>{{ contextTitle }}</h3>
        <p v-if="selected" class="selected gotham-mono">
          {{ typeLabel(selected.type) }} · {{ selected.id.slice(0, 8) }}…
        </p>

        <div v-if="contextError" class="ctx-err">{{ contextError }}</div>

        <template v-else-if="ontologyObject">
          <div class="kv">
            <span class="k">{{ t('object.fieldType') }}</span>
            <span class="v">{{ typeLabel(ontologyObject.type) }}</span>
          </div>
          <div class="kv">
            <span class="k">{{ t('object.fieldStatus') }}</span>
            <span class="v">{{ ontologyObject.status || '—' }}</span>
          </div>
          <div class="kv" v-if="ontologyObject.lat != null && ontologyObject.lng != null">
            <span class="k">{{ t('object.fieldPosition') }}</span>
            <span class="v gotham-mono">
              {{ ontologyObject.lat.toFixed(4) }}, {{ ontologyObject.lng.toFixed(4) }}
            </span>
          </div>
          <div class="kv">
            <span class="k">{{ t('graph.linksCount') }}</span>
            <span class="v">{{ linkRows.length }}</span>
          </div>
        </template>

        <template v-else-if="legacySummary.length">
          <div v-for="row in legacySummary" :key="row.k" class="kv">
            <span class="k">{{ row.k }}</span>
            <span class="v">{{ row.v }}</span>
          </div>
        </template>

        <div class="actions" v-if="isOntologySelected">
          <button type="button" class="act open" @click="openSelectedObject">
            {{ t('graph.openObject') }}
          </button>
          <button
            type="button"
            class="act pin"
            :class="{ pinned: isPinned }"
            :disabled="pinBusy"
            @click="togglePin"
          >
            {{ pinBusy ? t('graph.pinning') : isPinned ? t('graph.unpin') : t('graph.pin') }}
          </button>
          <button
            type="button"
            class="act center"
            :disabled="!canToggleCenter"
            @click="toggleCenter"
          >
            {{ isSelectedCenter ? t('graph.clearCenter') : t('graph.setCenter') }}
          </button>
          <button
            type="button"
            class="act path"
            :disabled="!canSetPathEnd"
            @click="setPathEnd"
          >
            {{ t('graph.setPathEnd') }}
          </button>
          <button
            type="button"
            class="act path"
            :disabled="!canFindPath || pathBusy"
            @click="runPathFind"
          >
            {{ pathBusy ? t('graph.pathFinding') : t('graph.findPath') }}
          </button>
        </div>
        <p v-if="actionMsg" class="action-msg" :class="{ err: actionErr }">{{ actionMsg }}</p>
        <p v-if="pathBanner" class="action-msg">{{ pathBanner }}</p>

        <div class="sec" v-if="linkRows.length">
          <div class="sec-label">{{ t('graph.neighbors') }}</div>
          <ul class="link-list">
            <li v-for="row in linkRows" :key="row.id">
              <button type="button" class="link-btn" @click="focusNeighbor(row)">
                <span class="rel gotham-mono">{{ row.relLabel }}</span>
                <span class="dir">{{ row.dir }}</span>
                <span class="name">{{ row.otherName }}</span>
                <span class="otype gotham-mono">{{ typeLabel(row.otherType) }}</span>
              </button>
            </li>
          </ul>
        </div>

        <div class="sec" v-if="obsRows.length">
          <div class="sec-label">{{ t('graph.observations') }} ({{ obsRows.length }})</div>
          <ul class="obs-list">
            <li v-for="obs in obsRows" :key="obs.id" class="gotham-mono">
              <span class="osrc">{{ obs.source }}</span>
              <span class="okind">{{ obs.kind }}</span>
              <span class="otime">{{ obs.time }}</span>
            </li>
          </ul>
        </div>
      </aside>
    </div>
  </WorkspacePage>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { DEFAULT_GRAPH_REL_TYPES, GRAPH_REL_CHIP_TYPES, useGraphStore } from '@/stores/graph';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useInvestigationStore } from '@/stores/investigation';
import type { GraphSource } from '@/api/graph';
import { getGraphPath } from '@/api/graph';
import type { ObjectLink, OntologyObject, ObservationRow } from '@/api/objects';
import { useI18n } from '@/composables/useI18n';
import WorkspacePage from '@/components/WorkspacePage.vue';
import cytoscape from 'cytoscape';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const store = useGraphStore();
const selectedObject = useSelectedObjectStore();
const investigation = useInvestigationStore();
const cyRef = ref<HTMLDivElement | null>(null);
const selected = ref<{ id: string; type: string; label: string; rawId: string } | null>(null);
const error = ref('');
const pinBusy = ref(false);
const actionMsg = ref('');
const actionErr = ref(false);
const graphDepth = ref(1);
const pathEndId = ref<string | null>(null);
const pathEndLabel = ref('');
const pathBusy = ref(false);
const pathBanner = ref('');
let cyInstance: cytoscape.Core | null = null;

const sources: GraphSource[] = ['ontology', 'legacy', 'all'];
const relChipList = [...GRAPH_REL_CHIP_TYPES];

const edgeColors: Record<string, string> = {
  near: '#5ec8c8',
  located_in: '#d4a017',
  detected_near: '#e07a5f',
  bound_for: '#9b8cff',
  related_alert: '#c45c4a',
  same_as: '#e8c84a',
};

const colors: Record<string, string> = {
  track: '#d4a017',
  sensor: '#6a8a9e',
  area: '#c48a4a',
  alert: '#c45c4a',
  vessel: '#5ec8c8',
  facility: '#9b8cff',
  event: '#e07a5f',
  country: '#d4a017',
  platform: '#e8c84a',
  unknown: '#5c5863',
};

const isOntologySelected = computed(
  () => selected.value?.rawId?.startsWith('object:') || Boolean(store.context?.object)
);

const ontologyObject = computed<OntologyObject | null>(() => store.context?.object || null);

const contextError = computed(() => {
  const err = store.context?.error;
  return typeof err === 'string' ? err : '';
});

const contextTitle = computed(() => {
  if (ontologyObject.value?.name) return ontologyObject.value.name;
  if (selected.value?.label) return selected.value.label;
  const track = store.context?.track;
  if (track?.platform_name || track?.id) return track.platform_name || track.id;
  const area = store.context?.area;
  if (area?.name) return area.name;
  const sensor = store.context?.sensor;
  if (sensor?.name) return sensor.name;
  return '—';
});

const isPinned = computed(() => {
  const id = selected.value?.id;
  return id ? investigation.isPinned(id) : false;
});

const isSelectedCenter = computed(() => {
  if (!selected.value?.id) return false;
  return selected.value.id === (store.centerId || queryObjectId.value);
});

const canToggleCenter = computed(() => {
  if (!isOntologySelected.value || !selected.value?.id) return false;
  // Always allow clear when this node is center; otherwise allow set.
  return true;
});

const linkRows = computed(() => {
  void locale.value;
  const selfId = ontologyObject.value?.id || selected.value?.id;
  const links = (store.context?.links || []) as ObjectLink[];
  if (!selfId || !links.length) return [];
  return links.map((link) => {
    const outbound = link.srcId === selfId;
    return {
      id: link.id,
      relType: link.relType,
      relLabel: t(`object.rel.${link.relType}`, link.relType.replace(/_/g, ' ').toUpperCase()),
      dir: outbound ? '→' : '←',
      otherId: outbound ? link.dstId : link.srcId,
      otherName: (outbound ? link.dstName : link.srcName) || '—',
      otherType: (outbound ? link.dstType : link.srcType) || 'unknown',
    };
  });
});

const obsRows = computed(() => {
  const list = (store.context?.observations || []) as ObservationRow[];
  return list.slice(0, 8).map((o) => ({
    id: o.id,
    source: o.source || '—',
    kind: String(o.payload?.kind || o.payload?.event || o.externalId || '—'),
    time: o.observedAt
      ? new Date(o.observedAt).toISOString().replace('T', ' ').replace(/\.\d+Z$/, 'Z')
      : '—',
  }));
});

const legacySummary = computed(() => {
  void locale.value;
  const ctx = store.context;
  if (!ctx || ctx.object) return [] as { k: string; v: string }[];
  const rows: { k: string; v: string }[] = [];
  if (ctx.track) {
    rows.push({ k: t('graph.legacy.track'), v: String(ctx.track.platform_name || ctx.track.id || '—') });
    if (ctx.points?.length != null) {
      rows.push({ k: t('graph.legacy.points'), v: String(ctx.points.length) });
    }
  }
  if (ctx.area) {
    rows.push({ k: t('graph.legacy.area'), v: String(ctx.area.name || ctx.area.id || '—') });
  }
  if (ctx.sensor) {
    rows.push({ k: t('graph.legacy.sensor'), v: String(ctx.sensor.name || ctx.sensor.id || '—') });
  }
  if (ctx.alert) {
    rows.push({ k: t('graph.legacy.alert'), v: String(ctx.alert.id || '—') });
  }
  if (Array.isArray(ctx.sensors)) {
    rows.push({ k: t('graph.legacy.sensors'), v: String(ctx.sensors.length) });
  }
  if (Array.isArray(ctx.areas)) {
    rows.push({ k: t('graph.legacy.areas'), v: String(ctx.areas.length) });
  }
  if (Array.isArray(ctx.tracks)) {
    rows.push({ k: t('graph.legacy.tracks'), v: String(ctx.tracks.length) });
  }
  if (Array.isArray(ctx.alerts)) {
    rows.push({ k: t('graph.legacy.alerts'), v: String(ctx.alerts.length) });
  }
  return rows;
});

const queryObjectId = computed(() => {
  const raw = route.query.object;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : '';
});

const centerBanner = computed(() => {
  void locale.value;
  if (!store.centerId) return '';
  return t('graph.centered').replace('{id}', store.centerId.slice(0, 8));
});

const showEmptyHint = computed(() => {
  if (store.loading || error.value) return false;
  if (!store.centerId && !queryObjectId.value) return false;
  return store.graph.nodes.length <= 1 && store.graph.edges.length === 0;
});

function typeLabel(type: string | null | undefined) {
  void locale.value;
  if (!type) return '—';
  return t(`objectType.${type.toLowerCase()}`, type.toUpperCase());
}

function relLabel(rel: string) {
  void locale.value;
  return t(`object.rel.${rel}`, rel.replace(/_/g, ' ').toUpperCase());
}

function relClass(rel: string) {
  return `rel-${rel.replace(/_/g, '-')}`;
}

function edgeDisplayLabel(rel: string) {
  void locale.value;
  return t(`object.rel.${rel}`, rel.replace(/_/g, ' ').toUpperCase());
}

async function switchSource(s: GraphSource) {
  store.source = s;
  await load();
}

async function onToggleRel(rel: string) {
  store.toggleRelType(rel);
  await load();
}

function openSelectedObject() {
  if (!selected.value) return;
  const uuid = selected.value.id;
  selectedObject.openById(uuid, {
    title: selected.value.label,
    lat: ontologyObject.value?.lat ?? store.context?.object?.lat ?? null,
    lng: ontologyObject.value?.lng ?? store.context?.object?.lng ?? null,
  });
}

async function togglePin() {
  if (!selected.value?.id || pinBusy.value || !isOntologySelected.value) return;
  pinBusy.value = true;
  actionMsg.value = '';
  actionErr.value = false;
  try {
    if (investigation.isPinned(selected.value.id)) {
      await investigation.unpin(selected.value.id);
      actionMsg.value = t('graph.unpinned');
    } else {
      const note = t('graph.pinNote');
      const ok = await investigation.pin(selected.value.id, note);
      if (!ok) throw new Error(investigation.error || t('graph.pinFail'));
      actionMsg.value = t('graph.pinned');
    }
  } catch (e: any) {
    actionErr.value = true;
    actionMsg.value = e?.message || t('graph.pinFail');
  } finally {
    pinBusy.value = false;
  }
}

function setAsCenter() {
  if (!selected.value?.id || isSelectedCenter.value) return;
  void router.replace({
    path: '/graph',
    query: { ...route.query, object: selected.value.id },
  });
}

function clearCenter() {
  const nextQuery = { ...route.query };
  delete nextQuery.object;
  store.centerId = null;
  store.context = null;
  void router.replace({ path: '/graph', query: nextQuery });
}

function toggleCenter() {
  if (isSelectedCenter.value) clearCenter();
  else setAsCenter();
}

function focusNeighbor(row: { otherId: string; otherName: string; otherType: string }) {
  if (!cyInstance) {
    void router.replace({
      path: '/graph',
      query: { ...route.query, object: row.otherId },
    });
    return;
  }
  const candidates = [`object:${row.otherId}`, row.otherId];
  for (const nid of candidates) {
    const node = cyInstance.$id(nid);
    if (node && node.length) {
      void selectCyNode(node);
      cyInstance.animate({
        fit: { eles: node.closedNeighborhood(), padding: 60 },
        duration: 350,
      });
      return;
    }
  }
  // Neighbor not in current ego — re-center graph on them.
  void router.replace({
    path: '/graph',
    query: { ...route.query, object: row.otherId },
  });
}

async function selectCyNode(node: cytoscape.NodeSingular) {
  const rawId = node.id() as string;
  const type = node.data('type') as string;
  const label = node.data('label') as string;
  const id = rawId.includes(':') ? rawId.split(':').slice(1).join(':') : rawId;
  selected.value = { id, type, label, rawId };
  actionMsg.value = '';
  actionErr.value = false;
  node.select();
  try {
    await store.fetchContext(type, id);
  } catch (err: any) {
    store.context = { error: err?.response?.data?.message || err?.message };
  }
}

function visibleElements() {
  const center = store.centerId || queryObjectId.value;
  const allow = new Set(store.relTypes);
  const nodes = store.graph.nodes;
  // Centered mode: server already filtered by relTypes.
  // Global ontology/all: hide unchecked default vicinity types client-side.
  let edges = store.graph.edges;
  if (!center && store.source !== 'legacy') {
    edges = store.graph.edges.filter((e) => {
      const isDefault = (DEFAULT_GRAPH_REL_TYPES as readonly string[]).includes(e.label);
      return !isDefault || allow.has(e.label);
    });
  }

  const used = new Set<string>();
  for (const e of edges) {
    used.add(e.source);
    used.add(e.target);
  }
  const nodeList =
    center || edges.length === 0 ? nodes : nodes.filter((n) => used.has(n.id));

  return {
    nodes: nodeList.map((n) => ({
      data: {
        id: n.id,
        label: n.label,
        type: n.type,
        center: n.id === `object:${center}` || n.data?.center ? 1 : 0,
      },
    })),
    edges: edges.map((e) => ({
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        label: edgeDisplayLabel(e.label),
        rel: e.label,
      },
    })),
  };
}

async function load() {
  error.value = '';
  try {
    const center = queryObjectId.value || undefined;
    await store.fetchGraph(store.source, {
      center: queryObjectId.value,
      relTypes: [...store.relTypes],
      depth: center ? graphDepth.value : undefined,
      limit: queryObjectId.value ? 150 : undefined,
    });
  } catch (err: any) {
    error.value = err?.response?.data?.message || err?.message || t('graph.loadFailed');
    return;
  }
  renderCy();
}

async function setDepth(d: number) {
  graphDepth.value = Math.min(Math.max(d, 1), 3);
  if (queryObjectId.value || store.centerId) {
    await load();
  }
}

const canSetPathEnd = computed(() => {
  if (!isOntologySelected.value || !selected.value?.id) return false;
  const center = store.centerId || queryObjectId.value;
  return Boolean(center && selected.value.id !== center);
});

const canFindPath = computed(() => {
  const from = store.centerId || queryObjectId.value;
  return Boolean(from && pathEndId.value && pathEndId.value !== from);
});

function setPathEnd() {
  if (!selected.value?.id) return;
  pathEndId.value = selected.value.id;
  pathEndLabel.value = selected.value.label || selected.value.id.slice(0, 8);
  pathBanner.value = t('graph.pathEndSet').replace('{name}', pathEndLabel.value);
  actionErr.value = false;
}

async function runPathFind() {
  const from = store.centerId || queryObjectId.value;
  if (!from || !pathEndId.value || pathBusy.value) return;
  pathBusy.value = true;
  pathBanner.value = '';
  try {
    const { data } = await getGraphPath({
      from,
      to: pathEndId.value,
      maxDepth: Math.max(graphDepth.value + 2, 5),
      relTypes: [...store.relTypes],
    });
    if (!data.found) {
      pathBanner.value = t('graph.pathNotFound');
      return;
    }
    pathBanner.value = t('graph.pathFound').replace('{n}', String(data.hops));
    // Overlay path subgraph into the current view.
    store.graph = {
      nodes: data.nodes,
      edges: data.edges,
      centerId: from,
    };
    renderCy();
    if (cyInstance && data.path.length) {
      const ids = data.path.map((id) => `object:${id}`);
      const eles = cyInstance.nodes().filter((n) => ids.includes(n.id()));
      if (eles.length) {
        cyInstance.animate({ fit: { eles, padding: 80 }, duration: 400 });
        eles.addClass('path-hop');
      }
    }
  } catch (err: any) {
    pathBanner.value = err?.response?.data?.message || err?.message || t('graph.pathFailed');
  } finally {
    pathBusy.value = false;
  }
}

function renderCy() {
  if (!cyRef.value) return;
  if (cyInstance) {
    cyInstance.destroy();
    cyInstance = null;
  }

  const els = visibleElements();
  const center = store.centerId || queryObjectId.value;

  const nodeStyles = Object.keys(colors).map((type) => ({
    selector: `node[type="${type}"]`,
    style: {
      'background-color': colors[type],
      ...(type === 'alert' || type === 'facility' ? { shape: 'rectangle' } : {}),
    },
  }));

  const edgeStyles = Object.keys(edgeColors).map((rel) => ({
    selector: `edge[rel="${rel}"]`,
    style: {
      'line-color': edgeColors[rel],
      'target-arrow-color': edgeColors[rel],
      color: edgeColors[rel],
      width: 2,
    },
  }));

  cyInstance = cytoscape({
    container: cyRef.value,
    elements: [...els.nodes, ...els.edges],
    style: [
      {
        selector: 'node',
        style: {
          label: 'data(label)',
          'background-color': '#5c5863',
          'text-valign': 'center',
          'text-halign': 'center',
          color: '#e8e2d2',
          'font-size': '11px',
          'font-family': 'IBM Plex Sans, sans-serif',
          width: 38,
          height: 38,
          'border-width': 1,
          'border-color': 'rgba(232,226,210,0.25)',
        },
      },
      ...nodeStyles,
      {
        selector: 'node[center = 1]',
        style: {
          'border-width': 3,
          'border-color': '#00ff9d',
          width: 48,
          height: 48,
          'font-size': '12px',
        },
      },
      {
        selector: 'node.path-hop',
        style: {
          'border-width': 3,
          'border-color': '#e8c84a',
          'background-color': '#c4a35a',
        },
      },
      {
        selector: 'edge',
        style: {
          width: 1.5,
          'line-color': 'rgba(232,226,210,0.22)',
          'target-arrow-color': 'rgba(232,226,210,0.35)',
          'target-arrow-shape': 'triangle',
          'curve-style': 'bezier',
          label: 'data(label)',
          color: '#8b8790',
          'font-size': '9px',
          'text-rotation': 'autorotate',
          'text-margin-y': -6,
        },
      },
      ...edgeStyles,
    ],
    layout: {
      name: 'cose',
      animate: true,
      fit: true,
      padding: 20,
    },
  });

  cyInstance.on('tap', 'node', async (evt) => {
    await selectCyNode(evt.target);
  });

  cyInstance.one('layoutstop', () => {
    focusObjectFromQuery(center);
  });
  focusObjectFromQuery(center);
}

function focusObjectFromQuery(objectId?: string) {
  const id = objectId || queryObjectId.value;
  if (!id || !cyInstance) return;
  const candidates = [`object:${id}`, id];
  for (const nid of candidates) {
    const node = cyInstance.$id(nid);
    if (node && node.length) {
      cyInstance.animate({
        fit: { eles: node.closedNeighborhood(), padding: 60 },
        duration: 400,
      });
      void selectCyNode(node);
      return;
    }
  }
}

watch(
  () => route.query.object,
  () => {
    void load();
  }
);

watch(
  () => route.query.depth,
  (raw) => {
    const n = typeof raw === 'string' ? Number(raw) : NaN;
    if (Number.isFinite(n) && n >= 1 && n <= 3) {
      graphDepth.value = Math.floor(n);
    }
  },
  { immediate: true }
);

onMounted(() => {
  void load();
});

onUnmounted(() => {
  if (cyInstance) {
    cyInstance.destroy();
    cyInstance = null;
  }
});
</script>

<style scoped>
.tabs {
  display: flex;
  gap: 0.25rem;
  flex-wrap: wrap;
}

.rel-tabs {
  max-width: 420px;
}

.tab,
.reload {
  border: 1px solid var(--gotham-border);
  background: transparent;
  color: var(--gotham-text-muted);
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.3rem 0.55rem;
  cursor: pointer;
  border-radius: 2px;
}

.tab.active,
.tab:hover,
.reload:hover {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.4);
}

.tab.rel.active.rel-near {
  color: #5ec8c8;
  border-color: rgba(94, 200, 200, 0.55);
}

.tab.rel.active.rel-located-in {
  color: #d4a017;
  border-color: rgba(212, 160, 23, 0.55);
}

.tab.rel.active.rel-detected-near {
  color: #e07a5f;
  border-color: rgba(224, 122, 95, 0.55);
}

.tab.rel.active.rel-same-as {
  color: #e8c84a;
  border-color: rgba(232, 200, 74, 0.55);
}

.tab.rel.active.rel-bound-for {
  color: #9b8cff;
  border-color: rgba(155, 140, 255, 0.55);
}

.tab.rel.active.rel-related-alert {
  color: #c45c4a;
  border-color: rgba(196, 92, 74, 0.55);
}

.center-banner {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 11px;
  color: #00ff9d;
  letter-spacing: 0.06em;
  margin-bottom: 0.4rem;
}

.clear-center {
  border: 1px solid rgba(0, 255, 157, 0.35);
  background: transparent;
  color: #00ff9d;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.2rem 0.45rem;
  cursor: pointer;
  border-radius: 2px;
  flex-shrink: 0;
}

.clear-center:hover {
  background: rgba(0, 255, 157, 0.1);
}

.error-banner {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.4rem 0.55rem;
  margin-bottom: 0.45rem;
  background: rgba(196, 92, 74, 0.12);
  border: 1px solid rgba(196, 92, 74, 0.35);
}

.error-banner p {
  margin: 0;
  flex: 1;
  font-size: 12px;
}

.error-banner button {
  border: 1px solid rgba(196, 92, 74, 0.5);
  background: transparent;
  color: #e8e2d2;
  padding: 0.25rem 0.5rem;
  cursor: pointer;
}

.workspace {
  flex: 1;
  min-height: 0;
  display: flex;
  border: 1px solid var(--gotham-border);
  overflow: hidden;
}

.cy-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
}

.cy-container {
  width: 100%;
  height: 100%;
  background: #07090c;
}

.empty-hint {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  background: rgba(7, 9, 12, 0.55);
}

.empty-hint p {
  margin: 0;
  max-width: 320px;
  padding: 0.75rem 1rem;
  border: 1px solid rgba(0, 255, 157, 0.35);
  background: rgba(12, 14, 18, 0.92);
  color: #c8c8c8;
  font-size: 12px;
  line-height: 1.45;
  text-align: center;
}

.detail {
  width: min(340px, 38vw);
  flex-shrink: 0;
  border-left: 1px solid var(--gotham-border);
  background: #0f141c;
  padding: 0.85rem;
  overflow: auto;
}

.detail h3 {
  margin: 0.35rem 0 0.4rem;
  font-size: 15px;
  font-weight: 600;
}

.selected {
  margin: 0 0 0.65rem;
  font-size: 11px;
  color: var(--gotham-text-muted);
}

.ctx-err {
  font-size: 12px;
  color: #c45c4a;
  margin-bottom: 0.5rem;
}

.kv {
  display: grid;
  grid-template-columns: minmax(64px, 5.5em) 1fr;
  gap: 0.35rem;
  margin-bottom: 0.3rem;
  font-size: 12px;
}

.kv .k {
  color: #6a707a;
  font-size: 10px;
  letter-spacing: 0.06em;
}

.kv .v {
  color: #e8e2d2;
  text-align: right;
  min-width: 0;
  word-break: break-word;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.65rem 0 0.4rem;
}

.act {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: transparent;
  color: #c8c4b8;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.35rem 0.5rem;
  cursor: pointer;
  border-radius: 2px;
}

.act:disabled {
  opacity: 0.4;
  cursor: default;
}

.act.open {
  border-color: rgba(212, 160, 23, 0.45);
  color: var(--gotham-accent);
  background: rgba(212, 160, 23, 0.08);
}

.act.open:hover:not(:disabled) {
  background: rgba(212, 160, 23, 0.16);
}

.act.pin {
  border-color: rgba(0, 255, 157, 0.35);
  color: #00ff9d;
}

.act.pin.pinned {
  border-color: rgba(212, 160, 23, 0.5);
  color: #d4a017;
}

.act.center {
  border-color: rgba(94, 200, 200, 0.45);
  color: #5ec8c8;
}

.action-msg {
  margin: 0 0 0.45rem;
  font-size: 11px;
  color: #6a707a;
}

.action-msg.err {
  color: #c45c4a;
}

.sec {
  margin-top: 0.7rem;
  padding-top: 0.55rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.sec-label {
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #67e8f9;
  margin-bottom: 0.35rem;
}

.link-list,
.obs-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.link-btn {
  width: 100%;
  display: grid;
  grid-template-columns: auto auto 1fr auto;
  gap: 0.35rem;
  align-items: center;
  padding: 0.35rem 0.3rem;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: #e8e2d2;
  text-align: left;
  cursor: pointer;
}

.link-btn:hover {
  background: rgba(0, 255, 157, 0.06);
  border-color: rgba(0, 255, 157, 0.3);
}

.link-btn .rel {
  font-size: 9px;
  color: #00ff9d;
}

.link-btn .dir {
  font-size: 10px;
  color: #6a707a;
}

.link-btn .name {
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.link-btn .otype {
  font-size: 9px;
  color: #6a707a;
  text-transform: uppercase;
}

.obs-list li {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.2rem 0.5rem;
  font-size: 10px;
  color: #8b8790;
  padding: 0.2rem 0;
}

.obs-list .osrc {
  color: #c8c4b8;
}

.obs-list .okind {
  text-align: right;
}

.obs-list .otime {
  grid-column: 1 / -1;
  color: #6a707a;
}
</style>
