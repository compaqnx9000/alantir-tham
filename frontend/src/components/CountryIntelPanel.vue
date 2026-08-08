<template>
  <div
    v-if="open"
    class="intel-shell"
    :class="{
      'intel-shell--docked': isDocked,
      'intel-shell--float': isSoloFloating,
      'intel-shell--grouped': inGroup,
      'intel-shell--merge-hint': isMergeHint,
      'intel-shell--hidden':
        (isDocked && !isActiveTab) || (inGroup && !isGroupActive),
    }"
  >
    <aside
      ref="panelRef"
      class="intel-panel"
      role="dialog"
      aria-label="Country Intel"
      :class="{ dragging, resizing, docked: isDocked, grouped: inGroup }"
      :style="panelStyle"
    >
      <header v-if="!inGroup" class="intel-chrome">
        <span class="chrome-title gotham-mono">• INTEL — {{ identity.name.toUpperCase() }}</span>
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
            title="Close"
            aria-label="Close"
            @mousedown.stop
            @click.stop="emit('close')"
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

      <div class="intel-identity">
        <div class="flag" aria-hidden="true">
          <img
            v-if="flagUrl"
            :src="flagUrl"
            :alt="identity.iso2"
            class="flag-img"
          />
          <span v-else>{{ identity.flagEmoji }}</span>
        </div>
        <div class="id-main">
          <div class="title-row">
            <h2>{{ identity.name.toUpperCase() }}</h2>
            <span class="official">
              {{ identity.officialName }} · {{ identity.capital }} · {{ identity.region }}
            </span>
          </div>
          <div class="tags">
            <span v-for="tag in identity.tags" :key="tag" class="tag">{{ tag }}</span>
          </div>
        </div>
        <div class="id-actions" data-no-drag>
          <button
            type="button"
            class="clear-hl"
            :title="t('globe.locateCountry')"
            @click="emit('locate')"
          >
            {{ t('globe.locateCountry') }}
          </button>
          <button
            type="button"
            class="clear-hl"
            :title="t('globe.clearHighlight')"
            @click="emit('clear')"
          >
            {{ t('globe.clearHighlight') }}
          </button>
        </div>
      </div>

      <nav class="intel-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="tab"
          :class="{ active: activeTab === tab.id }"
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
        </button>
      </nav>

      <div class="intel-body" v-if="activeTab === 'overview' && overview">
        <section class="overall-card">
          <div class="score-block">
            <span class="score" :style="{ color: levelColor }">{{ overview.overall.score }}</span>
            <span class="max">/ {{ overview.overall.max }}</span>
          </div>
          <div class="level-block">
            <span class="level" :style="{ color: levelColor }">
              {{ overview.overall.level }}
              <span class="trend">{{ trendArrow }} {{ overview.overall.trend }}</span>
            </span>
            <div class="bar">
              <i :style="{ width: scorePct + '%', background: levelColor }"></i>
            </div>
          </div>
        </section>

        <section class="risk-grid">
          <article v-for="risk in overview.risks" :key="risk.id" class="risk-card">
            <header>
              <span class="risk-label">{{ risk.label }}</span>
              <strong class="risk-score">{{ risk.score }}</strong>
            </header>
            <div class="risk-line" :style="{ background: risk.color }"></div>
            <p>{{ risk.summary }}</p>
          </article>
        </section>

        <section class="exec-card">
          <h3>EXECUTIVE SUMMARY</h3>
          <p>{{ overview.executiveSummary }}</p>
        </section>

        <section class="narrative">
          <h3>// KEY DEVELOPMENTS</h3>
          <ul class="dev-list">
            <li v-for="(item, i) in overview.keyDevelopments" :key="'d' + i">
              <span class="bullet">▸</span>
              <span>{{ item }}</span>
            </li>
          </ul>
        </section>

        <section class="narrative">
          <h3>// RISK FACTORS</h3>
          <ul class="risk-list">
            <li v-for="(item, i) in overview.riskFactors" :key="'r' + i">
              <span class="bang">!</span>
              <span>{{ item }}</span>
            </li>
          </ul>
          <p class="sources gotham-mono">
            {{ profile.meta.sources.join(' · ') }} · UPDATED DAILY
          </p>
        </section>

        <section class="stats-row">
          <div v-for="stat in overview.quickStats" :key="stat.label" class="stat-card">
            <span class="stat-label">{{ stat.label }}</span>
            <strong class="stat-value">{{ stat.value }}</strong>
            <span v-if="stat.note" class="stat-note">{{ stat.note }}</span>
          </div>
        </section>

        <section class="narrative">
          <h3>// ECONOMIC OUTLOOK</h3>
          <p class="body-text">{{ overview.economicOutlook }}</p>
        </section>

        <section class="narrative fx">
          <h3>// EXCHANGE RATES</h3>
          <div class="fx-grid">
            <div
              v-for="fx in overview.exchangeRates.rates"
              :key="fx.quote"
              class="fx-row"
            >
              <span class="fx-label">
                1 {{ overview.exchangeRates.base }} → {{ fx.quote }}
              </span>
              <span class="fx-value gotham-mono">{{ formatRate(fx.rate) }}</span>
            </div>
          </div>
        </section>
      </div>

      <div class="intel-body" v-else-if="activeTab === 'economy' && economy">
        <CountryIntelEconomy :page="economy" />
      </div>

      <div class="intel-body" v-else-if="activeTab === 'trade' && trade">
        <CountryIntelTrade :page="trade" />
      </div>

      <div class="intel-body" v-else-if="activeTab === 'society' && society">
        <CountryIntelSociety :page="society" />
      </div>

      <div class="intel-body" v-else-if="activeTab === 'demographics' && demographics">
        <CountryIntelDemographics :page="demographics" />
      </div>

      <div class="intel-body" v-else-if="activeTab === 'security' && security">
        <CountryIntelSecurity :page="security" />
      </div>

      <div class="intel-body" v-else-if="activeTab === 'environment' && environment">
        <CountryIntelEnvironment :page="environment" />
      </div>

      <div
        class="intel-body intel-body--feed"
        v-else-if="activeTab === 'intel' && intel"
      >
        <CountryIntelFeed :page="intel" />
      </div>

      <div class="intel-body empty" v-else>
        <p class="placeholder">{{ activeTab.toUpperCase() }} — content coming soon</p>
      </div>

      <div
        v-if="isSoloFloating"
        class="resize-handle"
        title="拖动调整高度"
        @mousedown.prevent="onResizeStart"
      />
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';
import type {
  CountryIntelProfile,
  DemographicsPage,
  EconomyPage,
  EnvironmentPage,
  IntelPage,
  IntelTabId,
  OverviewPage,
  SecurityPage,
  SocietyPage,
  TradePage,
} from '@/types/countryIntel';
import { INTEL_TABS } from '@/types/countryIntel';
import CountryIntelEconomy from '@/components/CountryIntelEconomy.vue';
import CountryIntelTrade from '@/components/CountryIntelTrade.vue';
import CountryIntelSociety from '@/components/CountryIntelSociety.vue';
import CountryIntelDemographics from '@/components/CountryIntelDemographics.vue';
import CountryIntelSecurity from '@/components/CountryIntelSecurity.vue';
import CountryIntelEnvironment from '@/components/CountryIntelEnvironment.vue';
import CountryIntelFeed from '@/components/CountryIntelFeed.vue';
import { useRightDockStore } from '@/stores/rightDock';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{
  open: boolean;
  profile: CountryIntelProfile | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'clear'): void;
  (e: 'locate'): void;
}>();

const { t } = useI18n();
const rightDock = useRightDockStore();
const tabs = INTEL_TABS;
/** Target on-screen size in physical px (matches OS display-scale rulers). */
const PANEL_WIDTH_PX = 500;
const PANEL_HEIGHT_PX = 1000;
const MIN_HEIGHT_CSS = 280;
/** Snap back to right dock when released near the edge. */
const DOCK_SNAP_PX = 56;
const DOCK_TAB_H = 28; /* float-group bottom tabs */
const DOCK_TAB_STRIP_W = 28; /* right-dock vertical tabs */
const UNDOCK_THRESHOLD_PX = 20;

const activeTab = ref<IntelTabId>('overview');
const panelRef = ref<HTMLElement | null>(null);
const pos = ref({ x: 0, y: 12 });
const dragging = ref(false);
const resizing = ref(false);
const panelCssWidth = ref(PANEL_WIDTH_PX);
const panelCssHeight = ref(PANEL_HEIGHT_PX);

const isDocked = computed(() => props.open && rightDock.entries.intel.docked);
const isFloating = computed(() => props.open && !rightDock.entries.intel.docked);
const inGroup = computed(() => rightDock.inFloatGroup('intel'));
const isGroupActive = computed(() => rightDock.isFloatGroupActive('intel'));
const isSoloFloating = computed(() => isFloating.value && !inGroup.value);
const isMergeHint = computed(() => rightDock.mergeHintId === 'intel');
const isActiveTab = computed(() => rightDock.activeId === 'intel');
const dockWidth = computed(() => rightDock.widthPx);
const CHROME_H = 36;

let dragOrigin = { mouseX: 0, mouseY: 0, x: 0, y: 0 };
let resizeOrigin = { mouseY: 0, height: 0 };
let floatingHeightCss = 0;
let onWinResize: (() => void) | null = null;

function syncPanelCssSize(resetFloatingHeight = false) {
  const dpr = window.devicePixelRatio || 1;
  panelCssWidth.value = Math.round(PANEL_WIDTH_PX / dpr);
  if (resetFloatingHeight || !floatingHeightCss) {
    floatingHeightCss = Math.round(PANEL_HEIGHT_PX / dpr);
  }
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

function syncFloatRect() {
  rightDock.setFloatRect('intel', {
    x: pos.value.x,
    y: pos.value.y,
    w: panelCssWidth.value,
    h: panelCssHeight.value,
  });
}

function placeFloating(at?: { x: number; y: number }) {
  const { w: parentW, h: parentH } = parentBox();
  const height = clampHeight(floatingHeightCss || panelCssHeight.value, at?.y ?? 12);
  panelCssHeight.value = height;
  const x = at?.x ?? Math.max(8, parentW - panelCssWidth.value - 48);
  const y = at?.y ?? 24;
  pos.value = {
    x: Math.min(Math.max(0, x), Math.max(0, parentW - panelCssWidth.value)),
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
    rightDock.undock('intel');
    syncPanelCssSize();
    void nextTick(() => placeFloating());
    return;
  }
  rightDock.dock('intel');
}

watch(
  () => props.open,
  async (v, was) => {
    if (v) {
      activeTab.value = 'overview';
      const name = props.profile?.identity?.name;
      const label = name ? `INTEL — ${name.toUpperCase()}` : 'INTEL';
      if (!was) {
        rightDock.openDocked('intel', label);
      } else {
        rightDock.setOpen('intel', true, label);
      }
      syncPanelCssSize(true);
      return;
    }
    rightDock.setOpen('intel', false);
  }
);

watch(
  () => props.profile?.identity?.name,
  (name) => {
    if (props.open) {
      rightDock.setTitle('intel', name ? `INTEL — ${name.toUpperCase()}` : 'INTEL');
    }
  }
);

watch(
  () => isSoloFloating.value,
  async (floating) => {
    if (!floating || !props.open) return;
    syncPanelCssSize();
    await nextTick();
    const stored = rightDock.floatRect.intel;
    placeFloating({ x: stored.x, y: stored.y });
  }
);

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
    minWidth: `${panelCssWidth.value}px`,
    maxWidth: `${panelCssWidth.value}px`,
    height: `${panelCssHeight.value}px`,
    minHeight: `${MIN_HEIGHT_CSS}px`,
    maxHeight: 'none',
  };
});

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
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', onDragEnd);
}

function undockAtPointer(e: MouseEvent) {
  syncPanelCssSize();
  const stage = stageEl();
  const rect = stage?.getBoundingClientRect();
  const parentW = stage?.clientWidth ?? window.innerWidth;
  const parentH = stage?.clientHeight ?? window.innerHeight;
  const floatH = clampHeight(
    floatingHeightCss || Math.round(parentH * 0.85),
    12
  );
  floatingHeightCss = floatH;
  panelCssHeight.value = floatH;

  const localX = rect ? e.clientX - rect.left : e.clientX;
  const localY = rect ? e.clientY - rect.top : e.clientY;
  const nextX = Math.min(
    Math.max(0, localX - panelCssWidth.value * 0.45),
    Math.max(0, parentW - panelCssWidth.value)
  );
  const nextY = Math.min(
    Math.max(0, localY - 16),
    Math.max(0, parentH - floatH)
  );
  pos.value = { x: nextX, y: nextY };
  syncFloatRect();
  rightDock.undock('intel');
  dragOrigin = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    x: nextX,
    y: nextY,
  };
}

function onDragMove(e: MouseEvent) {
  if (!dragging.value) return;

  if (isDocked.value) {
    const dx = e.clientX - dragOrigin.mouseX;
    const dy = e.clientY - dragOrigin.mouseY;
    if (Math.hypot(dx, dy) < UNDOCK_THRESHOLD_PX) return;
    undockAtPointer(e);
    return;
  }

  const { w: parentW, h: parentH } = parentBox();
  const panelW = panelCssWidth.value;
  const panelH = panelCssHeight.value;
  let nextX = dragOrigin.x + (e.clientX - dragOrigin.mouseX);
  let nextY = dragOrigin.y + (e.clientY - dragOrigin.mouseY);

  nextX = Math.min(Math.max(0, nextX), Math.max(0, parentW - panelW));
  nextY = Math.min(Math.max(0, nextY), Math.max(0, parentH - panelH));

  pos.value = { x: nextX, y: nextY };
  syncFloatRect();
  rightDock.findMergeTarget('intel', {
    x: nextX,
    y: nextY,
    w: panelW,
    h: panelH,
  });
}

function onDragEnd() {
  if (!dragging.value) {
    window.removeEventListener('mousemove', onDragMove);
    window.removeEventListener('mouseup', onDragEnd);
    return;
  }
  dragging.value = false;
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', onDragEnd);

  if (isDocked.value) {
    rightDock.clearMergeHint();
    return;
  }
  syncFloatRect();
  const target = rightDock.findMergeTarget('intel', {
    x: pos.value.x,
    y: pos.value.y,
    w: panelCssWidth.value,
    h: panelCssHeight.value,
  });
  if (target) {
    rightDock.mergeFloatWindows('intel', target);
    rightDock.clearMergeHint();
    return;
  }
  rightDock.clearMergeHint();
  const parentW = stageEl()?.clientWidth ?? window.innerWidth;
  const distToRight = parentW - (pos.value.x + panelCssWidth.value);
  if (distToRight <= DOCK_SNAP_PX) {
    rightDock.dock('intel');
  }
}

function onResizeStart(e: MouseEvent) {
  if (e.button !== 0 || !isSoloFloating.value) return;
  resizing.value = true;
  resizeOrigin = {
    mouseY: e.clientY,
    height: panelCssHeight.value,
  };
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', onResizeEnd);
}

function onResizeMove(e: MouseEvent) {
  if (!resizing.value) return;
  const next = resizeOrigin.height + (e.clientY - resizeOrigin.mouseY);
  panelCssHeight.value = clampHeight(next);
  floatingHeightCss = panelCssHeight.value;
}

function onResizeEnd() {
  resizing.value = false;
  window.removeEventListener('mousemove', onResizeMove);
  window.removeEventListener('mouseup', onResizeEnd);
}

onWinResize = () => {
  if (!props.open || !isSoloFloating.value) return;
  syncPanelCssSize();
  placeFloating(pos.value);
};
window.addEventListener('resize', onWinResize);

onUnmounted(() => {
  onDragEnd();
  onResizeEnd();
  if (onWinResize) window.removeEventListener('resize', onWinResize);
  rightDock.setOpen('intel', false);
});

const identity = computed(
  () =>
    props.profile?.identity || {
      name: '—',
      officialName: '—',
      iso2: '—',
      iso3: '—',
      capital: '—',
      region: '—',
      flagEmoji: '🏳️',
      tags: [],
    }
);

const flagUrl = computed(() => {
  const iso = identity.value.iso2?.trim().toLowerCase();
  if (!iso || iso === '—' || iso.length !== 2) return '';
  return `https://flagcdn.com/${iso}.svg`;
});

const overview = computed<OverviewPage | null>(
  () => props.profile?.pages.overview ?? null
);

const economy = computed<EconomyPage | null>(
  () => props.profile?.pages.economy ?? null
);

const trade = computed<TradePage | null>(
  () => props.profile?.pages.trade ?? null
);

const society = computed<SocietyPage | null>(
  () => props.profile?.pages.society ?? null
);

const demographics = computed<DemographicsPage | null>(
  () => props.profile?.pages.demographics ?? null
);

const security = computed<SecurityPage | null>(
  () => props.profile?.pages.security ?? null
);

const environment = computed<EnvironmentPage | null>(
  () => props.profile?.pages.environment ?? null
);

const intel = computed<IntelPage | null>(
  () => props.profile?.pages.intel ?? null
);

const scorePct = computed(() => {
  const o = overview.value?.overall;
  if (!o?.max) return 0;
  return Math.max(0, Math.min(100, (o.score / o.max) * 100));
});

const levelColor = computed(() => {
  const score = overview.value?.overall.score ?? 0;
  if (score <= 25) return '#3dff9a';
  if (score <= 50) return '#5ec8c8';
  if (score <= 75) return '#e6a23c';
  return '#f56c6c';
});

const trendArrow = computed(() => {
  const d = overview.value?.overall.trendDirection;
  if (d === 'up') return '↑';
  if (d === 'down') return '↓';
  return '→';
});

function formatRate(rate: number) {
  if (rate >= 0.01) return rate.toFixed(4);
  return rate.toFixed(6);
}
</script>

<style scoped>
.intel-shell {
  position: absolute;
  inset: 0;
  z-index: 29;
  pointer-events: none;
}

.intel-shell--docked {
  z-index: 29;
}

.intel-shell--float {
  z-index: 32;
}

.intel-shell--grouped {
  z-index: 34;
}

.intel-shell--merge-hint .intel-panel {
  outline: 2px solid rgba(0, 255, 157, 0.75);
  outline-offset: -2px;
}

.intel-shell--hidden {
  visibility: hidden;
  pointer-events: none !important;
}

.intel-panel {
  position: absolute;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #0e1014;
  border: 1px solid rgba(0, 255, 157, 0.35);
  border-radius: 10px;
  box-shadow: -12px 0 40px rgba(0, 0, 0, 0.55);
  color: #e8e8e8;
  font-family: 'IBM Plex Sans', 'Noto Sans SC', sans-serif;
  pointer-events: auto;
  z-index: 31;
  transition: border-radius 0.12s ease, box-shadow 0.12s ease;
}

.intel-panel.docked {
  border-radius: 0;
  border: none;
  border-left: 1px solid rgba(0, 255, 157, 0.28);
  box-shadow: none;
  z-index: 29;
}

.intel-panel.grouped {
  border-radius: 0;
  border: none;
  box-shadow: none;
  z-index: 34;
}

.intel-panel.dragging,
.intel-panel.resizing {
  user-select: none;
  transition: none;
}

.intel-panel.dragging {
  cursor: grabbing;
}

.intel-panel.resizing {
  cursor: ns-resize;
}

.resize-handle {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 8px;
  cursor: ns-resize;
  z-index: 2;
}

.resize-handle::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 3px;
  width: 36px;
  height: 3px;
  transform: translateX(-50%);
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.22);
}

.intel-chrome {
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
  flex-shrink: 0;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: #8b9099;
}

/* Visual Studio–style dotted drag grip */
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

.intel-panel.dragging .vs-grip {
  cursor: grabbing;
  opacity: 1;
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

.chrome-icon-btn:not(.pinned) .pin-ico {
  transform: rotate(45deg);
}

.chrome-ico {
  width: 14px;
  height: 14px;
  display: block;
}

.pin-ico {
  width: 12px;
  height: 12px;
  transition: transform 0.12s ease;
}

.intel-identity {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  padding: 1rem 1rem 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  min-width: 0;
}

.id-actions {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.35rem;
  margin-top: 0.15rem;
}

.clear-hl {
  padding: 0.28rem 0.55rem;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: transparent;
  color: #9aa0aa;
  font-size: 11px;
  letter-spacing: 0.04em;
  cursor: pointer;
  white-space: nowrap;
}

.clear-hl:hover {
  color: #e8e8e8;
  border-color: rgba(255, 255, 255, 0.35);
}

.flag {
  width: 36px;
  height: 24px;
  border-radius: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1d24;
  border: 1px solid rgba(255, 255, 255, 0.1);
  flex-shrink: 0;
  overflow: hidden;
  margin-top: 0.2rem;
}

.flag-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.id-main {
  min-width: 0;
  flex: 1;
}

.title-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
}

.title-row h2 {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.official {
  font-size: 11px;
  color: #8b9099;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.55rem;
}

.tag {
  font-size: 10px;
  letter-spacing: 0.04em;
  padding: 0.15rem 0.45rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #a0a6b0;
  border-radius: 2px;
}

.intel-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-template-rows: auto auto;
  gap: 0.45rem 0.4rem;
  padding: 0.7rem 0.9rem 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  flex-shrink: 0;
  min-width: 0;
}

.tab {
  width: 100%;
  min-width: 0;
  padding: 0.38rem 0.2rem;
  font-size: 10px;
  letter-spacing: 0.08em;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: #7a8088;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}

.tab.active {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.55);
  background: rgba(0, 255, 157, 0.06);
}

.tab:hover:not(.active) {
  color: #b0b6be;
  border-color: rgba(255, 255, 255, 0.1);
}

.intel-body {
  flex: 1;
  overflow-y: auto;
  padding: 0.9rem 1rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.intel-body.empty {
  align-items: center;
  justify-content: center;
}

.intel-body--feed {
  overflow: hidden;
  padding-bottom: 0.75rem;
}

.placeholder {
  color: #6a707a;
  font-size: 12px;
  letter-spacing: 0.1em;
}

.overall-card {
  display: flex;
  gap: 1rem;
  align-items: center;
  padding: 0.85rem 1rem;
  background: #14171e;
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.score-block {
  display: flex;
  align-items: baseline;
  gap: 0.2rem;
}

.score {
  font-size: 2.4rem;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.max {
  font-size: 0.95rem;
  color: #6a707a;
}

.level-block {
  flex: 1;
  min-width: 0;
}

.level {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.trend {
  font-weight: 600;
  margin-left: 0.35rem;
}

.bar {
  margin-top: 0.55rem;
  height: 4px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  overflow: hidden;
}

.bar i {
  display: block;
  height: 100%;
  border-radius: 2px;
}

.risk-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.55rem;
}

.risk-card {
  padding: 0.7rem 0.75rem 0.8rem;
  background: #14171e;
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.risk-card header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.5rem;
}

.risk-label {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #9aa0aa;
  font-weight: 600;
}

.risk-score {
  font-size: 1.15rem;
  font-variant-numeric: tabular-nums;
}

.risk-line {
  height: 2px;
  margin: 0.4rem 0 0.55rem;
  border-radius: 1px;
}

.risk-card p {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  color: #a8adb8;
}

.exec-card {
  padding: 0.85rem 0.9rem;
  background: #171a22;
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.exec-card h3,
.narrative h3 {
  margin: 0 0 0.55rem;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #7a808a;
  font-weight: 600;
}

.exec-card p,
.body-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: #c5cad3;
}

.dev-list,
.risk-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.45rem;
}

.dev-list li,
.risk-list li {
  display: flex;
  gap: 0.5rem;
  font-size: 12px;
  line-height: 1.45;
  color: #c5cad3;
}

.bullet {
  color: #3dff9a;
  flex-shrink: 0;
}

.bang {
  color: #f56c6c;
  font-weight: 700;
  flex-shrink: 0;
  width: 1rem;
  text-align: center;
}

.sources {
  margin: 0.75rem 0 0;
  font-size: 9px;
  letter-spacing: 0.1em;
  color: #5c626c;
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}

.stat-card {
  padding: 0.7rem 0.65rem;
  background: #14171e;
  border: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.stat-label {
  font-size: 9px;
  letter-spacing: 0.12em;
  color: #7a808a;
}

.stat-value {
  font-size: 1.15rem;
  font-weight: 700;
}

.stat-note {
  font-size: 10px;
  color: #5c626c;
}

.fx-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.45rem 1.25rem;
}

.fx-row {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 12px;
}

.fx-label {
  color: #8b9099;
}

.fx-value {
  color: #f0f2f5;
  font-variant-numeric: tabular-nums;
}

.fx {
  padding-bottom: 0.5rem;
  border: 1px solid rgba(61, 255, 154, 0.15);
  padding: 0.75rem 0.85rem;
  background: #12151b;
}
</style>
