<template>
  <aside
    v-if="links.open"
    class="link-panel"
    :class="{
      'link-panel--docked': isDocked,
      'link-panel--hidden': isDocked && !isActiveTab,
    }"
    :style="dockedStyle"
    role="dialog"
    :aria-label="t('links.panel')"
  >
    <header class="lp-head">
      <span class="lp-title gotham-mono">• {{ t('links.panel') }}</span>
      <div class="lp-head-actions">
        <button
          type="button"
          class="chrome-icon-btn"
          :title="t('links.close')"
          @click="closePanel"
        >
          ×
        </button>
      </div>
    </header>

    <div class="lp-body">
      <div class="sec">
        <div class="sec-label">{{ t('links.center') }}</div>
        <div class="center-row">
          <span class="center-name">{{ centerTitle }}</span>
          <button
            type="button"
            class="mini"
            :disabled="!selectedObject.objectId"
            :title="t('links.useSelected')"
            @click="useSelectedAsCenter"
          >
            {{ t('links.useSelected') }}
          </button>
        </div>
      </div>

      <div class="sec">
        <div class="sec-label">{{ t('links.depth') }}</div>
        <div class="chips">
          <button
            v-for="d in [1, 2, 3]"
            :key="d"
            type="button"
            class="chip"
            :class="{ active: links.depth === d }"
            @click="onDepth(d)"
          >
            {{ d }}
          </button>
        </div>
        <p class="hint">{{ t('links.depthHint') }}</p>
      </div>

      <div class="sec">
        <div class="sec-label">{{ t('graph.filterRel') }}</div>
        <div class="chips wrap">
          <button
            v-for="rel in relChipList"
            :key="rel"
            type="button"
            class="chip rel"
            :class="{ active: links.relTypes.includes(rel) }"
            @click="onToggleRel(rel)"
          >
            {{ relLabel(rel) }}
          </button>
        </div>
      </div>

      <div class="sec">
        <div class="sec-label">
          {{ t('links.minConfidence') }}
          <span class="conf-pct gotham-mono">{{ confPctLabel }}</span>
        </div>
        <input
          class="conf-range"
          type="range"
          min="0"
          max="100"
          step="5"
          :value="Math.round(links.minConfidence * 100)"
          @input="onMinConfidence(($event.target as HTMLInputElement).value)"
        />
        <p class="hint">{{ t('links.minConfidenceHint') }}</p>
      </div>

      <div class="sec actions-row">
        <button type="button" class="act" :disabled="!links.centerId || links.loading" @click="runExpand">
          {{ links.loading ? t('links.expanding') : t('links.expand') }}
        </button>
        <button type="button" class="act ghost" :disabled="!links.centerId" @click="openFullGraph">
          {{ t('links.openGraph') }}
        </button>
        <label class="map-tog">
          <input v-model="links.mapVisible" type="checkbox" />
          {{ t('links.mapOverlay') }}
        </label>
      </div>

      <p v-if="links.error" class="err">{{ links.error }}</p>

      <p v-if="links.centerId && !links.loading" class="stats gotham-mono">
        {{
          t('links.stats')
            .replace('{nodes}', String(graphStats.nodes))
            .replace('{edges}', String(graphStats.edges))
            .replace('{h1}', String(graphStats.h1))
            .replace('{h2}', String(graphStats.h2))
            .replace('{h3}', String(graphStats.h3))
        }}
      </p>
      <p
        v-if="links.centerId && !links.loading && depthCapHint"
        class="hint warn"
      >
        {{ depthCapHint }}
      </p>

      <div class="sec">
        <div class="sec-label">
          {{ t('links.neighbors') }} ({{ neighborRows.length }})
        </div>
        <div v-if="!links.centerId" class="muted">{{ t('links.needCenter') }}</div>
        <div v-else-if="!neighborRows.length && !links.loading" class="muted">
          {{ t('links.noNeighbors') }}
        </div>
        <template v-for="group in neighborGroups" :key="group.hop">
          <div v-if="group.rows.length" class="hop-group-label gotham-mono">
            {{ t('links.hopGroup').replace('{n}', String(group.hop)) }} · {{ group.rows.length }}
          </div>
          <button
            v-for="row in group.rows"
            :key="row.id"
            type="button"
            class="nbr"
            :class="'hop-' + row.hop"
            @click="openNeighbor(row)"
          >
            <span class="hop-badge gotham-mono">{{ row.hop }}</span>
            <span class="rel gotham-mono">{{ row.relLabel }}</span>
            <span class="dir">{{ row.dir }}</span>
            <span class="name">{{ row.name }}</span>
            <span
              v-if="row.confidence != null"
              class="conf gotham-mono"
              :title="t('links.confidence')"
            >{{ Math.round(row.confidence * 100) }}%</span>
            <span class="otype gotham-mono">{{ typeLabel(row.type) }}</span>
          </button>
        </template>
      </div>

      <div class="sec path-sec">
        <div class="sec-label">{{ t('links.path') }}</div>
        <div class="center-row">
          <span class="center-name muted-target">
            {{ pathTargetTitle }}
          </span>
          <button
            type="button"
            class="mini"
            :disabled="!selectedObject.objectId || selectedObject.objectId === links.centerId"
            @click="useSelectedAsTarget"
          >
            {{ t('links.setTarget') }}
          </button>
        </div>
        <div class="actions-row">
          <button
            type="button"
            class="act"
            :disabled="!links.centerId || !links.pathToId || links.pathBusy"
            @click="runPath"
          >
            {{ links.pathBusy ? t('links.pathFinding') : t('links.findPath') }}
          </button>
          <button
            type="button"
            class="act ghost"
            :disabled="!links.pathResult"
            @click="links.clearPath()"
          >
            {{ t('links.clearPath') }}
          </button>
        </div>
        <p v-if="links.pathError === 'not found'" class="muted">{{ t('links.pathNotFound') }}</p>
        <p v-else-if="links.pathError && links.pathError !== 'need both ends'" class="err">
          {{ links.pathError }}
        </p>
        <p v-else-if="links.pathError === 'need both ends'" class="muted">
          {{ t('links.needPathEnds') }}
        </p>
        <ol v-if="links.pathResult?.found" class="path-list">
          <li v-for="(n, i) in links.pathResult.nodes" :key="n.id">
            <button type="button" class="path-hop" @click="openNode(n)">
              <span class="hop gotham-mono">{{ i }}</span>
              <span class="name">{{ n.label }}</span>
              <span class="otype gotham-mono">{{ typeLabel(n.type) }}</span>
            </button>
          </li>
        </ol>
        <p v-if="links.pathResult?.found" class="muted hops">
          {{ t('links.hops').replace('{n}', String(links.pathResult.hops)) }}
        </p>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import { useLinkAnalysisStore } from '@/stores/linkAnalysis';
import { useRightDockStore } from '@/stores/rightDock';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { GRAPH_REL_CHIP_TYPES } from '@/stores/graph';
import type { GraphNode } from '@/types/graph';

const { t, locale } = useI18n();
const router = useRouter();
const links = useLinkAnalysisStore();
const rightDock = useRightDockStore();
const selectedObject = useSelectedObjectStore();

const relChipList = [...GRAPH_REL_CHIP_TYPES];

const isDocked = computed(() => links.open && rightDock.entries.links?.docked);
const isActiveTab = computed(() => rightDock.activeId === 'links');

const dockedStyle = computed(() => {
  if (!isDocked.value) return undefined;
  return {
    width: `${rightDock.widthPx}px`,
    maxWidth: `${rightDock.widthPx}px`,
  };
});

const centerTitle = computed(() => {
  if (links.centerLabel) return links.centerLabel;
  if (links.centerId) return links.centerId.slice(0, 8) + '…';
  return t('links.noCenter');
});

const pathTargetTitle = computed(() => {
  if (links.pathToLabel) return links.pathToLabel;
  if (links.pathToId) return links.pathToId.slice(0, 8) + '…';
  return t('links.noTarget');
});

const hopByNodeId = computed(() => {
  const cid = links.centerId;
  const dist = new Map<string, number>();
  if (!cid) return dist;
  const centerKey = `object:${cid}`;
  dist.set(centerKey, 0);
  // BFS on returned undirected edges
  let frontier = [centerKey];
  for (let hop = 0; hop < 3 && frontier.length; hop++) {
    const next: string[] = [];
    for (const e of links.edges) {
      for (const [a, b] of [
        [e.source, e.target],
        [e.target, e.source],
      ] as const) {
        if (!frontier.includes(a) || dist.has(b)) continue;
        dist.set(b, hop + 1);
        next.push(b);
      }
    }
    frontier = next;
  }
  return dist;
});

const graphStats = computed(() => {
  const hops = hopByNodeId.value;
  let h1 = 0;
  let h2 = 0;
  let h3 = 0;
  for (const n of links.nodes) {
    const h = hops.get(n.id);
    if (h === 1) h1 += 1;
    else if (h === 2) h2 += 1;
    else if (h === 3) h3 += 1;
  }
  return {
    nodes: Math.max(links.nodes.length - (links.centerId ? 1 : 0), 0),
    edges: links.edges.length,
    h1,
    h2,
    h3,
  };
});

const depthCapHint = computed(() => {
  void locale.value;
  if (!links.centerId || links.loading) return '';
  const s = graphStats.value;
  const maxHop = s.h3 > 0 ? 3 : s.h2 > 0 ? 2 : s.h1 > 0 ? 1 : 0;
  if (links.depth <= maxHop) return '';
  if (maxHop <= 0) return '';
  return t('links.depthCapHint')
    .replace('{depth}', String(links.depth))
    .replace('{max}', String(maxHop));
});

type NeighborRow = {
  id: string;
  name: string;
  type: string;
  relLabel: string;
  dir: string;
  objectId: string;
  hop: number;
  confidence?: number;
};

const confPctLabel = computed(() => {
  const pct = Math.round(links.minConfidence * 100);
  return pct <= 0 ? t('links.minConfidenceOff') : `${pct}%`;
});

const neighborRows = computed(() => {
  void locale.value;
  const cid = links.centerId;
  if (!cid) return [] as NeighborRow[];
  const centerKey = `object:${cid}`;
  const hops = hopByNodeId.value;
  const rows: NeighborRow[] = [];
  const seen = new Set<string>();

  // Prefer an edge that connects each non-center node to a closer hop (parent link).
  for (const n of links.nodes) {
    if (n.id === centerKey) continue;
    if (!n.id.startsWith('object:')) continue;
    const hop = hops.get(n.id) ?? 0;
    if (hop < 1 || hop > links.depth) continue;
    const objectId = n.id.slice('object:'.length);
    if (seen.has(objectId)) continue;
    seen.add(objectId);

    let best: { rel: string; dir: string; edgeId: string; confidence?: number } | null = null;
    for (const e of links.edges) {
      const srcHop = hops.get(e.source) ?? 99;
      const dstHop = hops.get(e.target) ?? 99;
      if (e.source === n.id && dstHop === hop - 1) {
        best = { rel: e.label, dir: '←', edgeId: e.id, confidence: e.confidence };
        break;
      }
      if (e.target === n.id && srcHop === hop - 1) {
        best = { rel: e.label, dir: '→', edgeId: e.id, confidence: e.confidence };
        break;
      }
    }
    rows.push({
      id: best?.edgeId || n.id,
      name: n.label || objectId.slice(0, 8),
      type: n.type || 'unknown',
      relLabel: t(
        `object.rel.${best?.rel || 'near'}`,
        (best?.rel || 'near').replace(/_/g, ' ').toUpperCase()
      ),
      dir: best?.dir || '·',
      objectId,
      hop,
      confidence:
        best?.confidence != null && Number.isFinite(best.confidence)
          ? best.confidence
          : undefined,
    });
  }

  rows.sort((a, b) => a.hop - b.hop || a.name.localeCompare(b.name));
  return rows.slice(0, 80);
});

const neighborGroups = computed(() => {
  const groups = [1, 2, 3].map((hop) => ({
    hop,
    rows: neighborRows.value.filter((r) => r.hop === hop),
  }));
  return groups.filter((g) => g.hop <= links.depth);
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

function closePanel() {
  links.close();
}

function useSelectedAsCenter() {
  const id = selectedObject.objectId;
  if (!id) return;
  links.setCenter(id, selectedObject.fallbackTitle || '');
  void links.expand();
}

function useSelectedAsTarget() {
  const id = selectedObject.objectId;
  if (!id) return;
  links.setPathTarget(id, selectedObject.fallbackTitle || '');
}

function onDepth(d: number) {
  links.setDepth(d);
  void links.expand();
}

function onToggleRel(rel: string) {
  links.toggleRelType(rel);
  void links.expand();
}

function onMinConfidence(raw: string) {
  const pct = Number(raw);
  links.setMinConfidence(Number.isFinite(pct) ? pct / 100 : 0);
  void links.expand();
  if (links.pathToId) void links.findPath();
}

function runExpand() {
  void links.expand();
}

function runPath() {
  void links.findPath();
}

function openNeighbor(row: { objectId: string; name: string }) {
  selectedObject.openById(row.objectId, { title: row.name, history: 'push' });
}

function openNode(n: GraphNode) {
  if (!n.id.startsWith('object:')) return;
  selectedObject.openById(n.id.slice('object:'.length), {
    title: n.label,
    history: 'push',
  });
}

function openFullGraph() {
  if (!links.centerId) return;
  void router.push({
    path: '/graph',
    query: { object: links.centerId, depth: String(links.depth) },
  });
}

watch(
  () => links.open,
  (open) => {
    if (open) {
      rightDock.openDocked('links', t('links.panel'));
      if (links.centerId) void links.expand();
    } else {
      rightDock.setOpen('links', false);
    }
  },
  { immediate: true }
);

watch(
  () => [links.centerId, links.centerLabel] as const,
  ([id, label]) => {
    if (!links.open) return;
    const title = label
      ? `${t('links.panel')} — ${label}`
      : id
        ? `${t('links.panel')} — ${id.slice(0, 8)}`
        : t('links.panel');
    rightDock.setTitle('links', title);
  }
);
</script>

<style scoped>
.link-panel {
  position: absolute;
  top: 56px;
  right: 16px;
  bottom: 16px;
  width: min(400px, calc(100vw - 100px));
  z-index: 30;
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

.link-panel--docked {
  top: 0;
  right: 28px;
  bottom: 0;
  left: auto;
  width: 500px;
  max-width: 500px;
  z-index: 29;
  border: none;
  border-left: 1px solid rgba(0, 255, 157, 0.28);
  border-radius: 0;
  box-shadow: none;
}

.link-panel--hidden {
  visibility: hidden;
  pointer-events: none;
}

.lp-head {
  flex-shrink: 0;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0.85rem;
  background: #0a0c10;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.lp-title {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: #c5cad3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lp-head-actions {
  margin-left: auto;
}

.chrome-icon-btn {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: #8a909a;
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
}

.chrome-icon-btn:hover {
  color: #e8e8e8;
}

.lp-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.75rem 0.85rem 1.2rem;
}

.sec {
  margin-bottom: 0.95rem;
}

.sec-label {
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #6a707a;
  margin-bottom: 0.35rem;
}

.hint {
  margin: 0.4rem 0 0;
  font-size: 11px;
  line-height: 1.35;
  color: #6a707a;
}

.hint.warn {
  color: #c4a35a;
  margin: 0 0 0.65rem;
}

.stats {
  margin: 0 0 0.75rem;
  font-size: 11px;
  color: #8a909a;
}

.hop-group-label {
  margin: 0.55rem 0 0.2rem;
  font-size: 10px;
  letter-spacing: 0.06em;
  color: #5ec8c8;
}

.center-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.center-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: #e8e8e8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.muted-target {
  color: #9aa0a8;
}

.mini {
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: #c5cad3;
  font-size: 11px;
  padding: 0.2rem 0.45rem;
  cursor: pointer;
}

.mini:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.chips {
  display: flex;
  gap: 0.35rem;
}

.chips.wrap {
  flex-wrap: wrap;
}

.chip {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8a909a;
  font-size: 11px;
  padding: 0.2rem 0.5rem;
  cursor: pointer;
}

.chip.active {
  color: #0a0c10;
  background: #00ff9d;
  border-color: #00ff9d;
}

.chip.rel {
  font-size: 10px;
  letter-spacing: 0.04em;
}

.actions-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.act {
  border: 1px solid rgba(0, 255, 157, 0.45);
  background: rgba(0, 255, 157, 0.12);
  color: #00ff9d;
  font-size: 12px;
  padding: 0.3rem 0.65rem;
  cursor: pointer;
}

.act:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.act.ghost {
  border-color: rgba(255, 255, 255, 0.16);
  background: transparent;
  color: #c5cad3;
}

.map-tog {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 11px;
  color: #8a909a;
  margin-left: auto;
}

.muted {
  font-size: 12px;
  color: #6a707a;
}

.err {
  font-size: 12px;
  color: #e07a5f;
  margin: 0 0 0.5rem;
}

.nbr,
.path-hop {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  width: 100%;
  text-align: left;
  border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  background: transparent;
  color: #c5cad3;
  padding: 0.4rem 0.15rem;
  cursor: pointer;
  font-size: 12px;
}

.nbr:hover,
.path-hop:hover {
  background: rgba(255, 255, 255, 0.04);
}

.nbr .rel,
.path-hop .hop {
  flex-shrink: 0;
  color: #5ec8c8;
  font-size: 10px;
}

.nbr .hop-badge {
  flex-shrink: 0;
  min-width: 14px;
  text-align: center;
  color: #00ff9d;
  font-size: 10px;
}

.nbr.hop-2 .hop-badge {
  color: #e8c84a;
}

.nbr.hop-3 .hop-badge {
  color: #e07a5f;
}

.nbr .dir {
  color: #6a707a;
}

.nbr .name,
.path-hop .name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #e8e8e8;
}

.nbr .conf {
  flex-shrink: 0;
  font-size: 10px;
  color: #8a9a8e;
}

.nbr .otype,
.path-hop .otype {
  flex-shrink: 0;
  font-size: 10px;
  color: #6a707a;
}

.conf-pct {
  margin-left: 0.35rem;
  color: #5ec8c8;
  font-weight: 400;
}

.conf-range {
  width: 100%;
  margin: 0.25rem 0 0;
  accent-color: #5ec8c8;
}

.path-list {
  list-style: none;
  margin: 0.4rem 0 0;
  padding: 0;
}

.hops {
  margin-top: 0.35rem;
}

.path-sec {
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding-top: 0.75rem;
}
</style>
