<template>
  <aside
    v-if="visible"
    class="float-tab-host"
    :class="{ dragging, 'tab-tearing': Boolean(tabDrag?.torn) }"
    :style="hostStyle"
    aria-label="Floating tab group"
  >
    <header class="fth-chrome">
      <span class="fth-title gotham-mono">• {{ activeTitle }}</span>
      <span
        class="vs-grip"
        role="separator"
        :title="t('dock.dragUndock')"
        @mousedown.prevent="onGripDown"
      />
      <div class="fth-actions" data-no-drag>
        <button
          type="button"
          class="chrome-icon-btn pinned"
          :title="t('dock.dock')"
          @click="dock.dockFloatGroup()"
        >
          <svg class="chrome-ico pin-ico" viewBox="0 0 16 16" aria-hidden="true">
            <path
              fill="currentColor"
              d="M6.2 1.75h3.6c.35 0 .65.3.65.65v1.7h1.55c.3 0 .55.25.55.55v1.1H3.45v-1.1c0-.3.25-.55.55-.55H5.55v-1.7c0-.35.3-.65.65-.65zM7.35 6.9h1.3V14.1h-1.3V6.9z"
            />
          </svg>
        </button>
      </div>
    </header>

    <div class="fth-body" />

    <nav class="fth-tabs" aria-label="Floating tabs">
      <button
        v-for="id in dock.floatGroupTabs"
        :key="id"
        type="button"
        class="fth-tab"
        :class="{
          active: dock.floatGroup?.activeId === id,
          tearing: tabDrag?.torn && tabDrag.id === id,
        }"
        :title="`${dock.entries[id].title} — ${t('dock.dragTearTab')}`"
        @mousedown="onTabDown(id, $event)"
        @click="onTabClick(id, $event)"
      >
        <span class="fth-tab-label">{{ tabLabel(id) }}</span>
        <span class="fth-tab-close" title="关闭" @mousedown.stop @click.stop="closeTab(id)">×</span>
      </button>
    </nav>
  </aside>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { useRightDockStore, type RightDockPanelId } from '@/stores/rightDock';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useLinkAnalysisStore } from '@/stores/linkAnalysis';
import { useInvestigationStore } from '@/stores/investigation';
import { useWatchlistStore } from '@/stores/watchlist';
import { useI18n } from '@/composables/useI18n';

const emit = defineEmits<{ (e: 'close-intel'): void }>();
const { t } = useI18n();
const dock = useRightDockStore();
const selectedObject = useSelectedObjectStore();
const linkAnalysis = useLinkAnalysisStore();
const investigation = useInvestigationStore();
const watchlist = useWatchlistStore();

const TEAR_THRESHOLD_PX = 22;

const dragging = ref(false);
let dragOrigin = { mouseX: 0, mouseY: 0, x: 0, y: 0 };

type TabDrag = {
  id: RightDockPanelId;
  startX: number;
  startY: number;
  torn: boolean;
  grabX: number;
  grabY: number;
  suppressClick: boolean;
};
const tabDrag = ref<TabDrag | null>(null);

const visible = computed(() => dock.hasFloatGroup);
const g = computed(() => dock.floatGroup);

const hostStyle = computed(() => {
  const group = g.value;
  if (!group) return {};
  const collapsed = !group.activeId;
  return {
    left: `${group.x}px`,
    top: `${group.y}px`,
    width: `${group.w}px`,
    height: collapsed ? '72px' : `${group.h}px`,
  };
});

const activeTitle = computed(() => {
  const id = g.value?.activeId;
  if (!id) return '';
  return dock.entries[id]?.title || id;
});

function tabLabel(id: RightDockPanelId) {
  const title = dock.entries[id].title || id;
  return title.length > 16 ? title.slice(0, 16) + '…' : title;
}

function closeTab(id: RightDockPanelId) {
  if (id === 'object') {
    selectedObject.close();
    return;
  }
  if (id === 'links') {
    linkAnalysis.close();
    return;
  }
  if (id === 'investigation') {
    investigation.open = false;
    return;
  }
  if (id === 'watchlist') {
    watchlist.closePanel();
    return;
  }
  emit('close-intel');
}

function onTabClick(id: RightDockPanelId, e: MouseEvent) {
  if (tabDrag.value?.suppressClick) {
    e.preventDefault();
    e.stopPropagation();
    tabDrag.value = null;
    return;
  }
  dock.toggleFloatGroupActive(id);
}

function stageBox() {
  const el = document.querySelector('.globe-stage') as HTMLElement | null;
  return {
    w: el?.clientWidth ?? window.innerWidth,
    h: el?.clientHeight ?? window.innerHeight,
    rect: el?.getBoundingClientRect() ?? null,
  };
}

function clampFloatPos(x: number, y: number, fw: number, fh: number) {
  const { w, h } = stageBox();
  return {
    x: Math.min(Math.max(0, x), Math.max(0, w - fw)),
    y: Math.min(Math.max(0, y), Math.max(0, h - 80)),
  };
}

function onTabDown(id: RightDockPanelId, e: MouseEvent) {
  if (e.button !== 0) return;
  const target = e.target as HTMLElement | null;
  if (target?.closest('.fth-tab-close')) return;

  const group = g.value;
  if (!group) return;

  e.preventDefault();
  tabDrag.value = {
    id,
    startX: e.clientX,
    startY: e.clientY,
    torn: false,
    grabX: 48,
    grabY: 16,
    suppressClick: false,
  };
  window.addEventListener('mousemove', onTabMove);
  window.addEventListener('mouseup', onTabUp);
}

function onTabMove(e: MouseEvent) {
  const td = tabDrag.value;
  if (!td) return;

  const dx = e.clientX - td.startX;
  const dy = e.clientY - td.startY;

  if (!td.torn) {
    // Tear when pulled away from the tab strip (any direction past threshold).
    if (Math.hypot(dx, dy) < TEAR_THRESHOLD_PX) return;
    const group = g.value;
    if (!group) return;

    const { rect } = stageBox();
    const localX = rect ? e.clientX - rect.left : e.clientX;
    const localY = rect ? e.clientY - rect.top : e.clientY;
    const fw = group.w;
    const fh = group.h;
    const pos = clampFloatPos(localX - td.grabX, localY - td.grabY, fw, fh);

    dock.tearOutFromGroup(td.id, pos);
    td.torn = true;
    td.suppressClick = true;
    // Keep following pointer after tear-out.
    return;
  }

  // Drag the torn-out solo window while mouse is still down.
  const r = dock.floatRect[td.id];
  const { rect } = stageBox();
  const localX = rect ? e.clientX - rect.left : e.clientX;
  const localY = rect ? e.clientY - rect.top : e.clientY;
  const pos = clampFloatPos(localX - td.grabX, localY - td.grabY, r.w, r.h);
  dock.setFloatRect(td.id, pos);
}

function onTabUp() {
  window.removeEventListener('mousemove', onTabMove);
  window.removeEventListener('mouseup', onTabUp);
  const td = tabDrag.value;
  if (!td) return;
  if (!td.torn) {
    // Treated as a click — activate tab (click handler also runs).
    tabDrag.value = null;
    return;
  }
  // Keep suppressClick until click event fires, then clear in onTabClick.
  // If click doesn't fire (drag ended outside), clear now on next tick.
  window.setTimeout(() => {
    if (tabDrag.value?.suppressClick) tabDrag.value = null;
  }, 0);
}

function onGripDown(e: MouseEvent) {
  if (e.button !== 0 || !g.value) return;
  dragging.value = true;
  dragOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    x: g.value.x,
    y: g.value.y,
  };
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', onDragEnd);
}

function onDragMove(e: MouseEvent) {
  if (!dragging.value || !g.value) return;
  const { w, h } = stageBox();
  let nextX = dragOrigin.x + (e.clientX - dragOrigin.mouseX);
  let nextY = dragOrigin.y + (e.clientY - dragOrigin.mouseY);
  nextX = Math.min(Math.max(0, nextX), Math.max(0, w - g.value.w));
  nextY = Math.min(Math.max(0, nextY), Math.max(0, h - 40));
  dock.setFloatGroupPos(nextX, nextY);
}

function onDragEnd() {
  dragging.value = false;
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', onDragEnd);
  const group = g.value;
  if (!group) return;
  const { w } = stageBox();
  if (w - (group.x + group.w) <= 56) {
    dock.dockFloatGroup();
  }
}

onUnmounted(() => {
  onDragEnd();
  onTabUp();
});
</script>

<style scoped>
.float-tab-host {
  position: absolute;
  z-index: 33;
  display: flex;
  flex-direction: column;
  background: #0e1014;
  border: 1px solid rgba(0, 255, 157, 0.35);
  border-radius: 10px;
  box-shadow: -12px 0 40px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  pointer-events: auto;
}

.float-tab-host.dragging,
.float-tab-host.tab-tearing {
  user-select: none;
}

.fth-chrome {
  flex-shrink: 0;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0.85rem;
  background: #0a0c10;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.fth-title {
  flex-shrink: 1;
  min-width: 0;
  max-width: 46%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: #8b9099;
}

.vs-grip {
  flex: 1;
  align-self: center;
  min-width: 56px;
  height: 50%;
  margin: 0 0.25rem;
  cursor: grab;
  border-radius: 2px;
  opacity: 0.55;
  background-image: radial-gradient(
    circle at center,
    rgba(200, 205, 215, 0.85) 1.05px,
    transparent 1.2px
  );
  background-size: 5px 5px;
  background-position: center;
}

.vs-grip:hover {
  opacity: 0.9;
  background-color: rgba(255, 255, 255, 0.03);
}

.float-tab-host.dragging .vs-grip {
  cursor: grabbing;
  opacity: 1;
}

.fth-actions {
  display: flex;
  align-items: center;
  margin-left: auto;
}

.chrome-icon-btn {
  width: 22px;
  height: 22px;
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

.chrome-ico,
.pin-ico {
  width: 12px;
  height: 12px;
  display: block;
}

.fth-body {
  flex: 1;
  min-height: 0;
  position: relative;
  background: #0e1014;
}

.fth-tabs {
  flex-shrink: 0;
  display: flex;
  min-height: 28px;
  background: #0a0c10;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  overflow-x: auto;
}

.fth-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  max-width: 160px;
  padding: 0.35rem 0.55rem;
  border: none;
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  background: transparent;
  color: #7a8088;
  font-size: 11px;
  letter-spacing: 0.04em;
  cursor: grab;
  white-space: nowrap;
}

.fth-tab:hover {
  color: #c5cad3;
  background: rgba(255, 255, 255, 0.04);
}

.fth-tab.active {
  color: #e8e8e8;
  background: #14171e;
  box-shadow: inset 0 2px 0 #00ff9d;
}

.fth-tab.tearing {
  opacity: 0.35;
  cursor: grabbing;
}

.fth-tab-label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.fth-tab-close {
  width: 16px;
  height: 16px;
  line-height: 14px;
  text-align: center;
  border-radius: 3px;
  color: #6a707a;
  font-size: 14px;
  cursor: pointer;
}

.fth-tab-close:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
}
</style>
