import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

export type RightDockPanelId = 'object' | 'intel' | 'links' | 'investigation' | 'watchlist';

type DockEntry = {
  open: boolean;
  docked: boolean;
  title: string;
};

export type FloatRect = { x: number; y: number; w: number; h: number };

type FloatGroup = {
  ids: RightDockPanelId[];
  /** null = content collapsed (tabs stay); same as VS sidebar toggle */
  activeId: RightDockPanelId | null;
  x: number;
  y: number;
  w: number;
  h: number;
};

const DEFAULT_TITLES: Record<RightDockPanelId, string> = {
  object: '对象',
  intel: 'INTEL',
  links: '关联',
  investigation: '调查',
  watchlist: '观察',
};

const DEFAULT_FLOAT: Record<RightDockPanelId, FloatRect> = {
  object: { x: 24, y: 72, w: 400, h: 640 },
  intel: { x: 48, y: 48, w: 500, h: 720 },
  links: { x: 72, y: 96, w: 440, h: 680 },
  investigation: { x: 56, y: 64, w: 500, h: 720 },
  watchlist: { x: 40, y: 80, w: 400, h: 640 },
};

function overlapRatio(a: FloatRect, b: FloatRect) {
  const ax2 = a.x + a.w;
  const ay2 = a.y + a.h;
  const bx2 = b.x + b.w;
  const by2 = b.y + b.h;
  const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(ay2, by2) - Math.max(a.y, b.y));
  const area = ix * iy;
  if (area <= 0) return 0;
  const smaller = Math.min(a.w * a.h, b.w * b.h) || 1;
  return area / smaller;
}

export const useRightDockStore = defineStore('rightDock', () => {
  const entries = ref<Record<RightDockPanelId, DockEntry>>({
    object: { open: false, docked: true, title: DEFAULT_TITLES.object },
    intel: { open: false, docked: true, title: DEFAULT_TITLES.intel },
    links: { open: false, docked: true, title: DEFAULT_TITLES.links },
    investigation: { open: false, docked: true, title: DEFAULT_TITLES.investigation },
    watchlist: { open: false, docked: true, title: DEFAULT_TITLES.watchlist },
  });
  const activeId = ref<RightDockPanelId | null>(null);
  /** CSS px width of the docked panel content (excludes vertical tab strip). */
  const widthPx = ref(500);

  function setWidthPx(w: number) {
    widthPx.value = Math.min(Math.max(320, Math.round(w)), 720);
  }
  /** Vertical tab strip width when docked on the right (VS-style). */
  const tabStripPx = ref(28);

  /** Solo floating window geometry (when not in a float group). */
  const floatRect = ref<Record<RightDockPanelId, FloatRect>>({
    object: { ...DEFAULT_FLOAT.object },
    intel: { ...DEFAULT_FLOAT.intel },
    links: { ...DEFAULT_FLOAT.links },
    investigation: { ...DEFAULT_FLOAT.investigation },
    watchlist: { ...DEFAULT_FLOAT.watchlist },
  });

  /** Merged floating tabbed window (VS-style). */
  const floatGroup = ref<FloatGroup | null>(null);

  /** Visual drop target while dragging one float over another. */
  const mergeHintId = ref<RightDockPanelId | null>(null);

  const dockedTabs = computed(() =>
    (Object.keys(entries.value) as RightDockPanelId[]).filter(
      (id) => entries.value[id].open && entries.value[id].docked
    )
  );

  const hasDocked = computed(() => dockedTabs.value.length > 0);

  const floatGroupTabs = computed(() => {
    const g = floatGroup.value;
    if (!g) return [] as RightDockPanelId[];
    return g.ids.filter((id) => entries.value[id]?.open && !entries.value[id]?.docked);
  });

  const hasFloatGroup = computed(() => floatGroupTabs.value.length >= 2);

  function ensureActive() {
    const tabs = dockedTabs.value;
    if (!tabs.length) {
      activeId.value = null;
      return;
    }
    // Allow null activeId (= content collapsed). Only fix stale ids.
    if (activeId.value && !tabs.includes(activeId.value)) {
      activeId.value = tabs[tabs.length - 1];
    }
  }

  function pruneFloatGroup() {
    const g = floatGroup.value;
    if (!g) return;
    g.ids = g.ids.filter((id) => entries.value[id]?.open && !entries.value[id]?.docked);
    if (g.ids.length < 2) {
      floatGroup.value = null;
      return;
    }
    if (g.activeId && !g.ids.includes(g.activeId)) {
      g.activeId = g.ids[g.ids.length - 1];
    }
  }

  /** Content panel visible (not collapsed to tab strip only). */
  const contentExpanded = computed(() => Boolean(activeId.value));

  function setOpen(id: RightDockPanelId, open: boolean, title?: string) {
    const e = entries.value[id];
    e.open = open;
    if (title) e.title = title;
    if (open) {
      if (e.docked) {
        activeId.value = id;
      }
    } else {
      e.title = DEFAULT_TITLES[id];
      ensureActive();
      pruneFloatGroup();
    }
  }

  function setTitle(id: RightDockPanelId, title: string) {
    entries.value[id].title = title || DEFAULT_TITLES[id];
  }

  function setActive(id: RightDockPanelId) {
    if (!(entries.value[id]?.open && entries.value[id]?.docked)) return;
    activeId.value = id;
  }

  /** Click dock tab: show if hidden/other; collapse if already showing this tab. */
  function toggleActive(id: RightDockPanelId) {
    if (!(entries.value[id]?.open && entries.value[id]?.docked)) return;
    activeId.value = activeId.value === id ? null : id;
  }

  function setFloatGroupActive(id: RightDockPanelId) {
    if (!floatGroup.value) return;
    if (!floatGroup.value.ids.includes(id)) return;
    floatGroup.value.activeId = id;
  }

  function toggleFloatGroupActive(id: RightDockPanelId) {
    if (!floatGroup.value) return;
    if (!floatGroup.value.ids.includes(id)) return;
    floatGroup.value.activeId = floatGroup.value.activeId === id ? null : id;
  }

  function setFloatRect(id: RightDockPanelId, rect: Partial<FloatRect>) {
    floatRect.value[id] = { ...floatRect.value[id], ...rect };
  }

  function setFloatGroupPos(x: number, y: number) {
    if (!floatGroup.value) return;
    floatGroup.value.x = x;
    floatGroup.value.y = y;
  }

  function dock(id: RightDockPanelId) {
    const e = entries.value[id];
    if (!e.open) return;
    e.docked = true;
    activeId.value = id;
    pruneFloatGroup();
  }

  function undock(id: RightDockPanelId) {
    const e = entries.value[id];
    if (!e.open) return;
    e.docked = false;
    ensureActive();
  }

  function toggleDock(id: RightDockPanelId) {
    if (entries.value[id].docked) undock(id);
    else dock(id);
  }

  function isDocked(id: RightDockPanelId) {
    const e = entries.value[id];
    return Boolean(e.open && e.docked);
  }

  function isFloating(id: RightDockPanelId) {
    const e = entries.value[id];
    return Boolean(e.open && !e.docked);
  }

  function inFloatGroup(id: RightDockPanelId) {
    return Boolean(
      floatGroup.value &&
        floatGroupTabs.value.includes(id) &&
        entries.value[id]?.open &&
        !entries.value[id]?.docked
    );
  }

  function isFloatGroupActive(id: RightDockPanelId) {
    return inFloatGroup(id) && floatGroup.value?.activeId === id;
  }

  /** Call when opening a panel so it docks and becomes the active tab. */
  function openDocked(id: RightDockPanelId, title?: string) {
    const e = entries.value[id];
    e.open = true;
    e.docked = true;
    if (title) e.title = title;
    activeId.value = id;
    pruneFloatGroup();
  }

  function otherFloating(id: RightDockPanelId): RightDockPanelId | null {
    const ids = (Object.keys(entries.value) as RightDockPanelId[]).filter(
      (x) => x !== id && entries.value[x].open && !entries.value[x].docked
    );
    return ids[0] ?? null;
  }

  function findMergeTarget(draggedId: RightDockPanelId, dragged: FloatRect): RightDockPanelId | null {
    const other = otherFloating(draggedId);
    if (!other) {
      mergeHintId.value = null;
      return null;
    }
    // If other is already in a group, use group rect; else solo float rect.
    let target: FloatRect;
    if (floatGroup.value && floatGroup.value.ids.includes(other)) {
      const g = floatGroup.value;
      target = { x: g.x, y: g.y, w: g.w, h: g.h };
    } else {
      target = floatRect.value[other];
    }
    const hit = overlapRatio(dragged, target) >= 0.28;
    mergeHintId.value = hit ? other : null;
    return hit ? other : null;
  }

  function clearMergeHint() {
    mergeHintId.value = null;
  }

  function mergeFloatWindows(draggedId: RightDockPanelId, targetId: RightDockPanelId) {
    const a = entries.value[draggedId];
    const b = entries.value[targetId];
    if (!a?.open || !b?.open || a.docked || b.docked) return;

    let base: FloatRect;
    if (floatGroup.value && floatGroup.value.ids.includes(targetId)) {
      const g = floatGroup.value;
      base = { x: g.x, y: g.y, w: g.w, h: g.h };
    } else {
      base = { ...floatRect.value[targetId] };
    }

    const ids = new Set<RightDockPanelId>([targetId, draggedId]);
    if (floatGroup.value) {
      for (const id of floatGroup.value.ids) ids.add(id);
    }

    floatGroup.value = {
      ids: Array.from(ids),
      activeId: draggedId,
      x: base.x,
      y: base.y,
      w: Math.max(base.w, 440),
      h: Math.max(base.h, 520),
    };
    mergeHintId.value = null;
  }

  /** Pull a tab out of the merged float window into its own floating panel. */
  function tearOutFromGroup(id: RightDockPanelId, at?: { x: number; y: number }) {
    const g = floatGroup.value;
    if (!g || !g.ids.includes(id)) return;

    floatRect.value[id] = {
      x: at?.x ?? g.x + 28,
      y: at?.y ?? g.y + 28,
      w: g.w,
      h: g.h,
    };

    const remaining = g.ids.filter((x) => x !== id);
    if (remaining.length < 2) {
      // Last panel becomes a normal solo float at the old group position.
      const last = remaining[0];
      if (last) {
        floatRect.value[last] = {
          x: g.x,
          y: g.y,
          w: g.w,
          h: g.h,
        };
      }
      floatGroup.value = null;
      return;
    }

    g.ids = remaining;
    if (g.activeId === id) {
      g.activeId = remaining[remaining.length - 1] ?? null;
    }
  }

  function dockFloatGroup() {
    const tabs = floatGroupTabs.value;
    for (const id of tabs) {
      entries.value[id].docked = true;
    }
    if (tabs.length) activeId.value = tabs[tabs.length - 1];
    floatGroup.value = null;
  }

  return {
    entries,
    activeId,
    widthPx,
    setWidthPx,
    tabStripPx,
    floatRect,
    floatGroup,
    mergeHintId,
    dockedTabs,
    hasDocked,
    contentExpanded,
    floatGroupTabs,
    hasFloatGroup,
    setOpen,
    setTitle,
    setActive,
    toggleActive,
    setFloatGroupActive,
    toggleFloatGroupActive,
    setFloatRect,
    setFloatGroupPos,
    dock,
    undock,
    toggleDock,
    isDocked,
    isFloating,
    inFloatGroup,
    isFloatGroupActive,
    openDocked,
    findMergeTarget,
    clearMergeHint,
    mergeFloatWindows,
    tearOutFromGroup,
    dockFloatGroup,
    otherFloating,
  };
});
