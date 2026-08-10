<template>
  <div
    v-if="watchlist.panelOpen"
    class="wl-shell"
    :class="{
      'wl-shell--docked': isDocked,
      'wl-shell--float': isSoloFloating,
      'wl-shell--grouped': inGroup,
      'wl-shell--merge-hint': isMergeHint,
      'wl-shell--hidden':
        (isDocked && !isActiveTab) || (inGroup && !isGroupActive),
    }"
  >
    <aside
      ref="panelRef"
      class="wl-panel"
      role="dialog"
      :aria-label="t('watchlist.panelTitle')"
      :class="{ dragging, resizing, docked: isDocked, grouped: inGroup }"
      :style="panelStyle"
    >
      <header v-if="!inGroup" class="wl-chrome">
        <span class="chrome-title gotham-mono">
          • {{ t('watchlist.panelTitle') }}
          <span class="link" :class="ws.connected.value ? 'online' : 'offline'">
            {{ ws.connected.value ? t('iot.linkUp') : t('iot.linkDown') }}
          </span>
        </span>
        <span
          class="vs-grip"
          role="separator"
          :aria-label="t('dock.dragUndock')"
          :title="t('dock.dragUndock')"
          @mousedown.prevent="onGripDown"
        />
        <div class="chrome-actions" data-no-drag>
          <button
            type="button"
            class="chrome-icon-btn"
            :class="{ pinned: isDocked }"
            :title="isDocked ? t('dock.undock') : t('dock.dock')"
            :aria-label="isDocked ? t('dock.undock') : t('dock.dock')"
            @mousedown.stop
            @click.stop="toggleDock"
          >
            <svg class="chrome-ico pin-ico" viewBox="0 0 16 16" aria-hidden="true">
              <path
                fill="currentColor"
                d="M6.2 1.75h3.6c.35 0 .65.3.65.65v1.7h1.55c.3 0 .55.25.55.55v1.1H3.45v-1.1c0-.3.25-.55.55-.55H5.55v-1.7c0-.35.3-.65.65-.65zM7.35 6.9h1.3V14.1h-1.3V6.9z"
              />
            </svg>
          </button>
          <button
            type="button"
            class="chrome-icon-btn"
            :title="t('watchlist.close')"
            :aria-label="t('watchlist.close')"
            @mousedown.stop
            @click.stop="watchlist.closePanel()"
          >
            <svg class="chrome-ico" viewBox="0 0 16 16" aria-hidden="true">
              <path
                fill="currentColor"
                d="M3.2 3.2c.3-.3.8-.3 1.1 0L8 6.9l3.7-3.7c.3-.3.8-.3 1.1 0 .3.3.3.8 0 1.1L9.1 8l3.7 3.7c.3.3.3.8 0 1.1-.3.3-.8.3-1.1 0L8 9.1l-3.7 3.7c-.3.3-.8.3-1.1 0-.3-.3-.3-.8 0-1.1L6.9 8 3.2 4.3c-.3-.3-.3-.8 0-1.1z"
              />
            </svg>
          </button>
        </div>
      </header>

      <div class="wl-toolbar">
        <button type="button" class="tab" :class="{ on: tab === 'items' }" @click="tab = 'items'">
          {{ t('watchlist.tabItems') }} ({{ watchlist.itemCount }})
        </button>
        <button type="button" class="tab" :class="{ on: tab === 'hits' }" @click="onHitsTab">
          {{ t('watchlist.tabHits') }}
          <span v-if="watchlist.unreadCount" class="badge">{{ watchlist.unreadCount }}</span>
        </button>
        <button type="button" class="ghost" :disabled="busy" @click="refresh">
          {{ t('watchlist.refresh') }}
        </button>
      </div>

      <div class="wl-body">
        <template v-if="tab === 'items'">
          <div v-if="watchlist.loading && !watchlist.items.length" class="hint">
            {{ t('watchlist.loading') }}
          </div>
          <div v-else-if="!watchlist.items.length" class="hint">{{ t('watchlist.emptyItems') }}</div>
          <ul v-else class="list">
            <li v-for="it in watchlist.items" :key="it.id" class="card">
              <div class="row">
                <span class="kind gotham-mono">{{ typeLabel(it.targetType) }}</span>
                <button
                  type="button"
                  class="ghost tiny"
                  :title="it.notifyEnabled === false ? t('watchlist.notifyOff') : t('watchlist.notifyOn')"
                  @click="toggleNotify(it)"
                >
                  {{ it.notifyEnabled === false ? t('watchlist.muted') : t('watchlist.live') }}
                </button>
                <button type="button" class="ghost danger" @click="remove(it.id)">
                  {{ t('watchlist.remove') }}
                </button>
              </div>
              <button type="button" class="name" @click="openTarget(it)">
                {{ it.targetName || it.targetId.slice(0, 8) }}
              </button>
              <p v-if="it.note" class="note">{{ it.note }}</p>
              <div class="notify-fields">
                <input
                  class="nf"
                  :value="it.notifyWebhook || ''"
                  :placeholder="t('watchlist.webhookPh')"
                  @change="saveWebhook(it.id, ($event.target as HTMLInputElement).value)"
                />
                <input
                  class="nf"
                  :value="it.notifyEmail || ''"
                  :placeholder="t('watchlist.emailPh')"
                  @change="saveEmail(it.id, ($event.target as HTMLInputElement).value)"
                />
              </div>
              <div class="meta-row gotham-mono">
                <time>{{ fmt(it.createdAt) }}</time>
                <button
                  v-if="it.targetType === 'object'"
                  type="button"
                  class="ghost tiny"
                  @click="openGraphFor(it.targetId, it.targetName)"
                >
                  {{ t('watchlist.openGraph') }}
                </button>
                <button type="button" class="ghost tiny" @click="filterHits(it.id)">
                  {{ t('watchlist.timeline') }}
                </button>
              </div>
              <p v-if="it.lastHitAt" class="last-hit gotham-mono">
                {{ t('watchlist.lastHit') }} {{ fmt(it.lastHitAt) }}
              </p>
            </li>
          </ul>
        </template>

        <template v-else>
          <div class="hits-bar">
            <span v-if="watchlist.filterItemId" class="filter-chip">
              {{ t('watchlist.filtered') }}
              <button type="button" class="ghost tiny" @click="clearFilter">{{ t('watchlist.clearFilter') }}</button>
            </span>
            <button
              type="button"
              class="ghost tiny"
              :disabled="!watchlist.unreadCount"
              @click="markRead"
            >
              {{ t('watchlist.markRead') }}
            </button>
          </div>
          <div v-if="watchlist.hitsLoading && !watchlist.hits.length" class="hint">
            {{ t('watchlist.loading') }}
          </div>
          <div v-else-if="!watchlist.hits.length" class="hint">{{ t('watchlist.emptyHits') }}</div>
          <ul v-else class="list timeline">
            <li
              v-for="h in watchlist.hits"
              :key="h.id"
              class="card hit"
              :class="{ unread: !h.readAt }"
            >
              <div class="row">
                <span class="kind gotham-mono">{{ typeLabel(h.targetType) }}</span>
                <time class="gotham-mono">{{ fmt(h.createdAt) }}</time>
              </div>
              <strong>{{ h.targetName || h.targetId?.slice(0, 8) || '—' }}</strong>
              <p class="desc">{{ h.summary || t('watchlist.hitDefault') }}</p>
              <div class="acts">
                <button type="button" class="locate" :disabled="!canOpenHit(h)" @click="openHit(h)">
                  {{ openHitLabel(h) }}
                </button>
                <button
                  v-if="graphObjectId(h)"
                  type="button"
                  class="locate"
                  @click="openGraphFor(graphObjectId(h)!, h.targetName)"
                >
                  {{ t('watchlist.openGraph') }}
                </button>
                <button
                  v-if="graphObjectId(h)"
                  type="button"
                  class="locate"
                  @click="openLinksFor(graphObjectId(h)!, h.targetName)"
                >
                  {{ t('watchlist.openLinks') }}
                </button>
              </div>
            </li>
          </ul>
        </template>
      </div>

      <div
        v-if="isDocked || isSoloFloating"
        class="resize-handle-w"
        title="拖动调整宽度"
        @mousedown.prevent="onWidthResizeStart"
      />
      <div
        v-if="isSoloFloating"
        class="resize-handle-s"
        title="拖动调整高度"
        @mousedown.prevent="onHeightResizeStart"
      />
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { useWebSocket } from '@/composables/useWebSocket';
import { useWatchlistStore } from '@/stores/watchlist';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useAreasStore } from '@/stores/areas';
import { useRightDockStore } from '@/stores/rightDock';
import { useMissionClockStore } from '@/stores/missionClock';
import { useLinkAnalysisStore } from '@/stores/linkAnalysis';
import { useRouter } from 'vue-router';
import { getAlert } from '@/api/alerts';
import type { WatchHit, WatchItem, WatchTargetType } from '@/api/watchlists';
import type { Alert } from '@/types/alert';
import { locateAlert } from '@/utils/alertActions';

const PANEL_ID = 'watchlist' as const;
const PANEL_WIDTH_PX = 400;
const PANEL_HEIGHT_PX = 640;
const MIN_WIDTH_CSS = 320;
const MAX_WIDTH_CSS = 720;
const MIN_HEIGHT_CSS = 280;
const DOCK_SNAP_PX = 56;
const DOCK_TAB_H = 28;
const DOCK_TAB_STRIP_W = 28;
const UNDOCK_THRESHOLD_PX = 20;
const CHROME_H = 36;

const { t, locale } = useI18n();
const watchlist = useWatchlistStore();
const selected = useSelectedObjectStore();
const areas = useAreasStore();
const rightDock = useRightDockStore();
const missionClock = useMissionClockStore();
const linkAnalysis = useLinkAnalysisStore();
const router = useRouter();
const ws = useWebSocket();
const tab = ref<'items' | 'hits'>('items');

const panelRef = ref<HTMLElement | null>(null);
const pos = ref({ x: 0, y: 12 });
const dragging = ref(false);
const resizing = ref(false);
const panelCssWidth = ref(PANEL_WIDTH_PX);
const panelCssHeight = ref(PANEL_HEIGHT_PX);

const isDocked = computed(() => watchlist.panelOpen && rightDock.entries.watchlist.docked);
const isFloating = computed(() => watchlist.panelOpen && !rightDock.entries.watchlist.docked);
const inGroup = computed(() => rightDock.inFloatGroup(PANEL_ID));
const isGroupActive = computed(() => rightDock.isFloatGroupActive(PANEL_ID));
const isSoloFloating = computed(() => isFloating.value && !inGroup.value);
const isMergeHint = computed(() => rightDock.mergeHintId === PANEL_ID);
const isActiveTab = computed(() => rightDock.activeId === PANEL_ID);
const dockWidth = computed(() => rightDock.widthPx);
const busy = computed(() => watchlist.loading || watchlist.hitsLoading);

let dragOrigin = { mouseX: 0, mouseY: 0, x: 0, y: 0 };
let resizeOrigin = { mouseX: 0, mouseY: 0, width: 0, height: 0 };
let resizeAxis: 'w' | 'h' | null = null;
let floatingHeightCss = 0;
let floatingWidthCss = 0;

function typeLabel(type: WatchTargetType | string | undefined) {
  void locale.value;
  if (type === 'object') return t('watchlist.typeObject');
  if (type === 'area') return t('watchlist.typeArea');
  if (type === 'alert_rule') return t('watchlist.typeRule');
  return type || '—';
}

function fmt(iso: string) {
  try {
    return new Date(iso).toISOString().replace('T', ' ').slice(0, 19) + 'Z';
  } catch {
    return iso;
  }
}

async function refresh() {
  await Promise.all([watchlist.refresh(), watchlist.refreshHits()]);
}

async function remove(id: string) {
  try {
    await watchlist.unwatchById(id);
  } catch {
    /* ignore */
  }
}

async function toggleNotify(it: WatchItem) {
  try {
    await watchlist.setNotify(it.id, it.notifyEnabled === false);
  } catch {
    /* ignore */
  }
}

async function saveWebhook(id: string, value: string) {
  try {
    await watchlist.setNotifyChannels(id, { notifyWebhook: value.trim() });
  } catch {
    /* ignore */
  }
}

async function saveEmail(id: string, value: string) {
  try {
    await watchlist.setNotifyChannels(id, { notifyEmail: value.trim() });
  } catch {
    /* ignore */
  }
}

function onHitsTab() {
  tab.value = 'hits';
}

async function filterHits(itemId: string) {
  tab.value = 'hits';
  await watchlist.setFilterItem(itemId);
}

async function clearFilter() {
  await watchlist.setFilterItem(null);
}

async function markRead() {
  try {
    await watchlist.markAllRead();
  } catch {
    /* ignore */
  }
}

function openHitLabel(h: WatchHit) {
  if (h.targetType === 'area') return t('watchlist.openArea');
  if (h.targetType === 'alert_rule' || h.alertId) return t('watchlist.replayHit');
  return t('watchlist.openObject');
}

function canOpenHit(h: WatchHit) {
  return Boolean(h.targetId || h.alertId || hitLatLng(h));
}

function hitDetail(h: WatchHit): Record<string, any> {
  return h.detail && typeof h.detail === 'object' ? h.detail : {};
}

function hitLatLng(h: WatchHit): { lat: number; lng: number } | null {
  const d = hitDetail(h);
  const lat = Number(d.lat ?? d.event_lat);
  const lng = Number(d.lon ?? d.lng ?? d.event_lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function graphObjectId(h: WatchHit): string | null {
  if (h.targetType === 'object' && h.targetId) return h.targetId;
  const d = hitDetail(h);
  const oid = d.objectId || d.object_id || d.area_object_id;
  return oid ? String(oid) : null;
}

function scrubToHit(h: WatchHit) {
  const ms = Date.parse(h.createdAt);
  if (!Number.isFinite(ms)) return;
  const ageH = (Date.now() - ms) / 3600_000;
  if (ageH > missionClock.rangeHours) {
    missionClock.setRangeHours(Math.min(48, Math.ceil(ageH) + 1));
  }
  missionClock.setMissionTimeMs(ms);
  missionClock.openPanel();
}

function alertFromHit(h: WatchHit): Alert | null {
  const d = hitDetail(h);
  const ll = hitLatLng(h);
  if (!h.alertId && !ll) return null;
  return {
    id: h.alertId || h.id,
    rule_id: String(d.ruleId || (h.targetType === 'alert_rule' ? h.targetId || '' : '')),
    event_id: '',
    severity: Number(d.severity) || 3,
    status: 'new',
    created_at: h.createdAt,
    acked_by: null,
    acked_at: null,
    resolved_at: null,
    rule_name: String(d.ruleName || h.targetName || 'watch hit'),
    rule_type: String(d.eventType || ''),
    event_type: String(d.eventType || 'watch'),
    description: h.summary || '',
    area_id: d.areaId ? String(d.areaId) : h.targetType === 'area' ? h.targetId || null : null,
    rule_area_id: d.areaId ? String(d.areaId) : null,
    event_lat: ll?.lat ?? null,
    event_lng: ll?.lng ?? null,
    area_object_id: d.area_object_id ? String(d.area_object_id) : null,
  };
}

function openGraphFor(objectId: string, name?: string | null) {
  void router.push({
    path: '/graph',
    query: { object: objectId, ...(name ? { label: name } : {}) },
  });
}

function openLinksFor(objectId: string, name?: string | null) {
  linkAnalysis.openPanel({
    centerId: objectId,
    centerLabel: name || '',
  });
  void router.push({ path: '/globe' });
}

function openTarget(it: WatchItem) {
  if (it.targetType === 'object') {
    selected.openById(it.targetId, {
      title: it.targetName || undefined,
      history: 'push',
    });
    return;
  }
  if (it.targetType === 'area') {
    areas.focusArea(it.targetId);
    return;
  }
  if (it.targetType === 'alert_rule') {
    void router.push({ path: '/alerts' });
  }
}

async function openHit(h: WatchHit) {
  void watchlist.markHitRead(h.id);
  scrubToHit(h);
  void router.push({ path: '/globe' });

  const d = hitDetail(h);
  const areaId =
    (d.areaId && String(d.areaId)) ||
    (h.targetType === 'area' && h.targetId ? h.targetId : '') ||
    '';
  if (areaId) areas.focusArea(areaId);

  let alert: Alert | null = null;
  if (h.alertId) {
    try {
      const res = await getAlert(h.alertId);
      alert = res.data || null;
    } catch {
      alert = null;
    }
  }
  if (!alert) alert = alertFromHit(h);

  if (alert) {
    await locateAlert(alert, {
      areas: areas.areas || [],
      ensureGlobe: () => {
        void router.push({ path: '/globe' });
      },
    });
    return;
  }

  if (h.targetType === 'object' && h.targetId) {
    selected.openById(h.targetId, {
      title: h.targetName || undefined,
      history: 'push',
    });
    return;
  }
  if (h.targetType === 'area' && h.targetId) {
    areas.focusArea(h.targetId);
    return;
  }
  if (h.targetType === 'alert_rule') {
    void router.push({ path: '/alerts' });
  }
}

function syncPanelCssSize(reset = false) {
  const dpr = window.devicePixelRatio || 1;
  if (reset || !floatingWidthCss) {
    floatingWidthCss = Math.round(PANEL_WIDTH_PX / dpr);
  }
  if (reset || !floatingHeightCss) {
    floatingHeightCss = Math.round(PANEL_HEIGHT_PX / dpr);
  }
  panelCssWidth.value = floatingWidthCss;
  panelCssHeight.value = floatingHeightCss;
}

function parentBox() {
  const parent = panelRef.value?.offsetParent as HTMLElement | null;
  return {
    w: parent?.clientWidth ?? window.innerWidth,
    h: parent?.clientHeight ?? window.innerHeight,
  };
}

function clampHeight(h: number, top = pos.value.y) {
  const { h: parentH } = parentBox();
  const maxH = Math.max(MIN_HEIGHT_CSS, parentH - top - 8);
  return Math.min(Math.max(MIN_HEIGHT_CSS, h), maxH);
}

function clampWidth(w: number) {
  return Math.min(Math.max(MIN_WIDTH_CSS, w), MAX_WIDTH_CSS);
}

function syncFloatRect() {
  rightDock.setFloatRect(PANEL_ID, {
    x: pos.value.x,
    y: pos.value.y,
    w: panelCssWidth.value,
    h: panelCssHeight.value,
  });
}

function placeFloating(at?: { x: number; y: number }) {
  const { w: parentW, h: parentH } = parentBox();
  const width = clampWidth(floatingWidthCss || panelCssWidth.value);
  const height = clampHeight(floatingHeightCss || panelCssHeight.value, at?.y ?? 12);
  panelCssWidth.value = width;
  panelCssHeight.value = height;
  floatingWidthCss = width;
  floatingHeightCss = height;
  const x = at?.x ?? Math.max(8, parentW - width - 48);
  const y = at?.y ?? 24;
  pos.value = {
    x: Math.min(Math.max(0, x), Math.max(0, parentW - width)),
    y: Math.min(Math.max(0, y), Math.max(0, parentH - height)),
  };
  syncFloatRect();
}

function toggleDock() {
  if (inGroup.value) {
    rightDock.dockFloatGroup();
    return;
  }
  if (isDocked.value) {
    rightDock.undock(PANEL_ID);
    syncPanelCssSize();
    void nextTick(() => placeFloating());
    return;
  }
  rightDock.dock(PANEL_ID);
}

function stageEl() {
  return panelRef.value?.closest('.globe-stage') as HTMLElement | null;
}

function onGripDown(e: MouseEvent) {
  if (e.button !== 0 || inGroup.value) return;
  dragging.value = true;
  dragOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    x: pos.value.x,
    y: pos.value.y,
  };
  if (isDocked.value) {
    const stage = stageEl();
    const stageRect = stage?.getBoundingClientRect();
    const left = e.clientX - (stageRect?.left ?? 0) - panelCssWidth.value / 2;
    const top = e.clientY - (stageRect?.top ?? 0) - CHROME_H / 2;
    rightDock.undock(PANEL_ID);
    syncPanelCssSize();
    placeFloating({ x: left, y: top });
    dragOrigin.x = pos.value.x;
    dragOrigin.y = pos.value.y;
  }
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', onDragEnd);
}

function onDragMove(e: MouseEvent) {
  if (!dragging.value) return;
  const { w: parentW, h: parentH } = parentBox();
  const nextX = dragOrigin.x + (e.clientX - dragOrigin.mouseX);
  const nextY = dragOrigin.y + (e.clientY - dragOrigin.mouseY);
  pos.value = {
    x: Math.min(Math.max(0, nextX), Math.max(0, parentW - panelCssWidth.value)),
    y: Math.min(Math.max(0, nextY), Math.max(0, parentH - panelCssHeight.value)),
  };
  syncFloatRect();
  rightDock.findMergeTarget(PANEL_ID, {
    x: pos.value.x,
    y: pos.value.y,
    w: panelCssWidth.value,
    h: panelCssHeight.value,
  });
}

function onDragEnd() {
  if (!dragging.value) return;
  dragging.value = false;
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', onDragEnd);

  const pulled = Math.hypot(
    pos.value.x - dragOrigin.x,
    pos.value.y - dragOrigin.y
  );
  if (pulled < UNDOCK_THRESHOLD_PX && isDocked.value) {
    rightDock.clearMergeHint();
    return;
  }

  const target = rightDock.findMergeTarget(PANEL_ID, {
    x: pos.value.x,
    y: pos.value.y,
    w: panelCssWidth.value,
    h: panelCssHeight.value,
  });
  if (target) {
    rightDock.mergeFloatWindows(PANEL_ID, target);
    rightDock.clearMergeHint();
    return;
  }
  rightDock.clearMergeHint();
  const parentW = stageEl()?.clientWidth ?? window.innerWidth;
  const distToRight = parentW - (pos.value.x + panelCssWidth.value);
  if (distToRight <= DOCK_SNAP_PX) {
    rightDock.dock(PANEL_ID);
  }
}

function onWidthResizeStart(e: MouseEvent) {
  if (e.button !== 0) return;
  resizing.value = true;
  resizeAxis = 'w';
  resizeOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    width: isDocked.value ? dockWidth.value : panelCssWidth.value,
    height: panelCssHeight.value,
  };
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', onResizeEnd);
}

function onHeightResizeStart(e: MouseEvent) {
  if (e.button !== 0 || !isSoloFloating.value) return;
  resizing.value = true;
  resizeAxis = 'h';
  resizeOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    width: panelCssWidth.value,
    height: panelCssHeight.value,
  };
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', onResizeEnd);
}

function onResizeMove(e: MouseEvent) {
  if (!resizing.value || !resizeAxis) return;
  if (resizeAxis === 'w') {
    const delta = resizeOrigin.mouseX - e.clientX;
    const next = clampWidth(resizeOrigin.width + delta);
    if (isDocked.value) {
      rightDock.setWidthPx(next);
    } else {
      panelCssWidth.value = next;
      floatingWidthCss = next;
      syncFloatRect();
    }
    return;
  }
  const nextH = clampHeight(resizeOrigin.height + (e.clientY - resizeOrigin.mouseY));
  panelCssHeight.value = nextH;
  floatingHeightCss = nextH;
  syncFloatRect();
}

function onResizeEnd() {
  resizing.value = false;
  resizeAxis = null;
  window.removeEventListener('mousemove', onResizeMove);
  window.removeEventListener('mouseup', onResizeEnd);
}

const panelStyle = computed(() => {
  if (isDocked.value) {
    return {
      top: '0',
      right: `${DOCK_TAB_STRIP_W}px`,
      left: 'auto',
      bottom: '0',
      width: `${dockWidth.value}px`,
      minWidth: `${dockWidth.value}px`,
      maxWidth: `${dockWidth.value}px`,
      height: '100%',
      minHeight: '100%',
      maxHeight: '100%',
    };
  }
  if (inGroup.value && rightDock.floatGroup) {
    const g = rightDock.floatGroup;
    return {
      left: `${g.x}px`,
      top: `${g.y + CHROME_H}px`,
      right: 'auto',
      width: `${g.w}px`,
      minWidth: `${g.w}px`,
      maxWidth: `${g.w}px`,
      height: `${g.h - CHROME_H - DOCK_TAB_H}px`,
      minHeight: `${g.h - CHROME_H - DOCK_TAB_H}px`,
      maxHeight: `${g.h - CHROME_H - DOCK_TAB_H}px`,
    };
  }
  return {
    left: `${pos.value.x}px`,
    top: `${pos.value.y}px`,
    right: 'auto',
    width: `${panelCssWidth.value}px`,
    minWidth: `${MIN_WIDTH_CSS}px`,
    maxWidth: `${MAX_WIDTH_CSS}px`,
    height: `${panelCssHeight.value}px`,
    minHeight: `${MIN_HEIGHT_CSS}px`,
    maxHeight: 'none',
  };
});

watch(
  () => watchlist.panelOpen,
  async (v, was) => {
    if (v) {
      const label = t('watchlist.chip');
      if (!was) {
        rightDock.openDocked(PANEL_ID, label);
      } else {
        rightDock.setOpen(PANEL_ID, true, label);
      }
      syncPanelCssSize(true);
      ws.connect();
      void refresh();
      return;
    }
    rightDock.setOpen(PANEL_ID, false);
  },
  { immediate: true }
);

watch(
  () => isSoloFloating.value,
  async (floating) => {
    if (!floating || !watchlist.panelOpen) return;
    syncPanelCssSize();
    await nextTick();
    const stored = rightDock.floatRect.watchlist;
    placeFloating({ x: stored.x, y: stored.y });
  }
);

watch(
  () => ws.lastMessage.value,
  (msg) => {
    if (!msg || msg.type !== 'watchlist:hit') return;
    watchlist.addHit(msg.payload as WatchHit);
    if (watchlist.panelOpen) tab.value = 'hits';
  }
);

const onWinResize = () => {
  if (!watchlist.panelOpen || !isSoloFloating.value) return;
  syncPanelCssSize();
  placeFloating(pos.value);
};
window.addEventListener('resize', onWinResize);

onMounted(() => {
  if (watchlist.panelOpen) {
    ws.connect();
    void refresh();
  }
});

onUnmounted(() => {
  onDragEnd();
  onResizeEnd();
  window.removeEventListener('resize', onWinResize);
  rightDock.setOpen(PANEL_ID, false);
});
</script>

<style scoped>
.wl-shell {
  position: absolute;
  inset: 0;
  z-index: 29;
  pointer-events: none;
}

.wl-shell--hidden {
  visibility: hidden;
  pointer-events: none;
}

.wl-shell--merge-hint .wl-panel {
  outline: 1px solid rgba(0, 255, 157, 0.55);
  outline-offset: -1px;
}

.wl-panel {
  position: absolute;
  z-index: 1;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  user-select: none;
}

.wl-panel.docked {
  border-radius: 0;
  border-right: none;
  box-shadow: -10px 0 28px rgba(0, 0, 0, 0.45);
}

.wl-panel.dragging {
  cursor: grabbing;
}

.wl-chrome {
  flex-shrink: 0;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0.85rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  background: #0a0c10;
}

.chrome-title {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 55%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: #8b9099;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.link {
  font-size: 9px;
  letter-spacing: 0.06em;
}
.link.online {
  color: #00ff9d;
}
.link.offline {
  color: #6a707a;
}

.vs-grip {
  flex: 1 1 auto;
  align-self: center;
  min-width: 40px;
  height: 50%;
  margin: 0 0.25rem;
  cursor: grab;
  border-radius: 2px;
  opacity: 0.55;
  background-image: radial-gradient(circle, rgba(255, 255, 255, 0.45) 1px, transparent 1.5px);
  background-size: 5px 5px;
  background-position: center;
}

.vs-grip:active {
  cursor: grabbing;
  opacity: 0.85;
}

.chrome-actions {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  flex-shrink: 0;
  margin-left: auto;
}

.chrome-icon-btn {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: #c8c8c8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.chrome-icon-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.08);
}

.chrome-icon-btn.pinned {
  color: #00ff9d;
}

.chrome-ico {
  width: 12px;
  height: 12px;
}

.wl-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  padding: 0.45rem 0.55rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  flex-shrink: 0;
  user-select: text;
}

.tab {
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.04em;
  padding: 0.22rem 0.4rem;
  cursor: pointer;
}
.tab.on {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.35);
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  padding: 0.22rem 0.4rem;
  cursor: pointer;
  margin-left: auto;
}
.ghost.danger {
  color: #c45c4a;
  border-color: rgba(196, 92, 74, 0.35);
  margin-left: 0;
}

.wl-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.45rem;
  user-select: text;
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
  gap: 0.3rem;
}

.card {
  padding: 0.5rem 0.55rem;
  border: 1px solid var(--gotham-border, rgba(255, 255, 255, 0.1));
  border-left: 2px solid #5ec8c8;
  background: rgba(255, 255, 255, 0.02);
}

.notify-fields {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-top: 0.35rem;
}

.notify-fields .nf {
  width: 100%;
  box-sizing: border-box;
  background: #0a0c10;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #c5cad3;
  font-size: 10px;
  padding: 0.2rem 0.35rem;
  border-radius: 3px;
}
.card.hit {
  border-left-color: #d4a017;
}
.card.hit.unread {
  border-left-color: #00ff9d;
  background: rgba(0, 255, 157, 0.04);
}

.badge {
  display: inline-block;
  margin-left: 0.25rem;
  min-width: 1rem;
  padding: 0 0.28rem;
  border-radius: 8px;
  background: #d4a017;
  color: #0a0c10;
  font-size: 9px;
  font-weight: 700;
  line-height: 1.4;
}

.hits-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  margin-bottom: 0.35rem;
}

.filter-chip {
  font-size: 10px;
  color: #9aa3b2;
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.35rem;
  margin-top: 0.25rem;
  font-size: 10px;
  color: #6a707a;
}

.last-hit {
  margin: 0.2rem 0 0;
  font-size: 10px;
  color: #8b93a3;
}

.ghost.tiny {
  font-size: 10px;
  padding: 0.12rem 0.35rem;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.kind {
  font-size: 10px;
  color: #5ec8c8;
}

.name {
  display: block;
  width: 100%;
  margin: 0.25rem 0 0.15rem;
  text-align: left;
  border: none;
  background: transparent;
  color: #e8e8e8;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}
.name:disabled {
  cursor: default;
  color: #c5cad3;
}

.note,
.desc {
  margin: 0.2rem 0;
  font-size: 11px;
  color: #9aa0a8;
}

time {
  font-size: 10px;
  color: #6a707a;
}

.acts {
  margin-top: 0.35rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.locate {
  border: 1px solid rgba(0, 255, 157, 0.3);
  background: transparent;
  color: #00ff9d;
  font-size: 10px;
  padding: 0.2rem 0.4rem;
  cursor: pointer;
}
.locate:disabled {
  opacity: 0.4;
  cursor: default;
}

.resize-handle-w {
  position: absolute;
  top: 0;
  left: 0;
  width: 5px;
  height: 100%;
  cursor: ew-resize;
  z-index: 3;
}

.resize-handle-s {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 6px;
  cursor: ns-resize;
  z-index: 3;
}

.resize-handle-s::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 2px;
  width: 28px;
  height: 2px;
  transform: translateX(-50%);
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.22);
}
</style>
