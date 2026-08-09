<template>
  <aside
    class="right-dock"
    :class="{
      visible: dock.hasDocked,
      collapsed: dock.hasDocked && !dock.contentExpanded,
    }"
    :style="dockStyle"
    aria-label="Right dock"
  >
    <div v-if="dock.contentExpanded" class="right-dock-body" />
    <nav v-if="dock.hasDocked" class="right-dock-tabs" aria-label="Docked panels">
      <button
        v-for="id in dock.dockedTabs"
        :key="id"
        type="button"
        class="dock-tab"
        :class="{ active: dock.activeId === id }"
        :title="dock.entries[id].title"
        @click="dock.toggleActive(id)"
        @dblclick="dock.undock(id)"
      >
        <span
          class="dock-tab-close"
          title="关闭"
          @click.stop="closeTab(id)"
        >×</span>
        <span class="dock-tab-label">{{ tabLabel(id) }}</span>
      </button>
    </nav>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRightDockStore, type RightDockPanelId } from '@/stores/rightDock';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useLinkAnalysisStore } from '@/stores/linkAnalysis';
import { useInvestigationStore } from '@/stores/investigation';
import { useWatchlistStore } from '@/stores/watchlist';

const emit = defineEmits<{ (e: 'close-intel'): void }>();

const dock = useRightDockStore();
const selectedObject = useSelectedObjectStore();
const linkAnalysis = useLinkAnalysisStore();
const investigation = useInvestigationStore();
const watchlist = useWatchlistStore();

const dockStyle = computed(() => {
  if (!dock.hasDocked) return { width: '0px' };
  // Collapsed: only the vertical tab strip (VS-style sidebar toggle).
  const w = dock.contentExpanded ? dock.widthPx + dock.tabStripPx : dock.tabStripPx;
  return { width: `${w}px` };
});

function tabLabel(id: RightDockPanelId) {
  const title = dock.entries[id].title || id;
  // Shorter labels for vertical strip
  if (id === 'intel') {
    const short = title.replace(/^INTEL\s*[—–-]\s*/i, '') || title;
    return short.length > 12 ? short.slice(0, 12) + '…' : short;
  }
  return title.length > 12 ? title.slice(0, 12) + '…' : title;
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
  if (id === 'intel') {
    emit('close-intel');
  }
}
</script>

<style scoped>
.right-dock {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 28;
  display: flex;
  flex-direction: row;
  align-items: stretch;
  background: transparent;
  border: none;
  box-shadow: none;
  overflow: visible;
  pointer-events: none;
  opacity: 0;
}

.right-dock.visible {
  pointer-events: auto;
  opacity: 1;
}

/* Collapsed: hug tab stack height — no full-height empty strip */
.right-dock.collapsed {
  bottom: auto;
  height: auto;
  align-items: flex-start;
}

.right-dock-body {
  flex: 1;
  min-width: 0;
  min-height: 0;
  background: #0e1014;
  border-left: 1px solid rgba(0, 255, 157, 0.28);
  box-shadow: -10px 0 28px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}

/* Tab stack only as tall as its tabs (not full viewport) */
.right-dock-tabs {
  flex-shrink: 0;
  align-self: flex-start;
  width: 28px;
  height: auto;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0;
  background: #0a0c10;
  border-left: 1px solid rgba(0, 255, 157, 0.28);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  overflow: hidden;
  position: relative;
  z-index: 30;
  box-shadow: -4px 4px 14px rgba(0, 0, 0, 0.35);
}

.dock-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 0.35rem;
  width: 100%;
  min-height: 72px;
  padding: 0.45rem 0.1rem 0.55rem;
  border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  background: transparent;
  color: #7a8088;
  font-size: 11px;
  letter-spacing: 0.06em;
  cursor: pointer;
}

.dock-tab:hover {
  color: #c5cad3;
  background: rgba(255, 255, 255, 0.04);
}

.dock-tab.active {
  color: #e8e8e8;
  background: #14171e;
  box-shadow: inset -2px 0 0 #00ff9d;
}

.dock-tab-label {
  writing-mode: vertical-rl;
  /* sideways: rotate CJK like Latin (mixed keeps 汉字 upright stacked). */
  text-orientation: sideways;
  max-height: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.2;
}

.dock-tab-close {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  line-height: 14px;
  text-align: center;
  border-radius: 3px;
  color: #6a707a;
  font-size: 12px;
}

.dock-tab-close:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
}
</style>
