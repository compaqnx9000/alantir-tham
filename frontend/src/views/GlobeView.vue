<template>
  <div class="globe-page">
    <main class="globe-stage">
      <CesiumGlobe ref="cesiumGlobeRef" @ready="onViewerReady" />
      <BasemapController v-if="viewer" :viewer="viewer" />
      <AreaLayer v-if="viewer" :viewer="viewer" />
      <MilitaryBasesLayer v-if="viewer" :viewer="viewer" />
      <EarthquakesLayer v-if="viewer" :viewer="viewer" />
      <PortsLayer v-if="viewer" :viewer="viewer" />
      <ChokepointsLayer v-if="viewer" :viewer="viewer" />
      <ShippingLanesLayer v-if="viewer" :viewer="viewer" />
      <HamRepeatersLayer v-if="viewer" :viewer="viewer" />
      <InternetOutagesLayer v-if="viewer" :viewer="viewer" />
      <MeshtasticLayer v-if="viewer" :viewer="viewer" />
      <PipelinesLayer v-if="viewer" :viewer="viewer" />
      <FloodsLayer v-if="viewer" :viewer="viewer" />
      <VolcanoesLayer v-if="viewer" :viewer="viewer" />
      <DustHazeLayer v-if="viewer" :viewer="viewer" />
      <SevereStormsLayer v-if="viewer" :viewer="viewer" />
      <SnowIceLayer v-if="viewer" :viewer="viewer" />
      <UnderseaCablesLayer v-if="viewer" :viewer="viewer" />
      <HeatColdLayer v-if="viewer" :viewer="viewer" />
      <OsintEventsLayer v-if="viewer" :viewer="viewer" />
      <GpsInterferenceLayer v-if="viewer" :viewer="viewer" />
      <DisplacementEventsLayer v-if="viewer" :viewer="viewer" />
      <FirmsFiresLayer v-if="viewer" :viewer="viewer" />
      <WeatherRadarLayer v-if="viewer" :viewer="viewer" />
      <LiveVesselsLayer v-if="viewer" :viewer="viewer" />
      <LiveAircraftLayer v-if="viewer" :viewer="viewer" />
      <CelestrakSatellitesLayer v-if="viewer" :viewer="viewer" />
      <IssTrackerLayer v-if="viewer" :viewer="viewer" />
      <NuclearFacilitiesLayer v-if="viewer" :viewer="viewer" />
      <BorderWaitTimesLayer v-if="viewer" :viewer="viewer" />
      <DayNightLayer v-if="viewer" :viewer="viewer" />
      <ObjectTrackLayer v-if="viewer" :viewer="viewer" />
      <BufferRingLayer v-if="viewer" :viewer="viewer" />
      <GeoResultsLayer v-if="viewer" :viewer="viewer" />
      <LinkAnalysisLayer v-if="viewer" :viewer="viewer" />
      <CountryPickLayer
        v-if="viewer"
        ref="countryPickRef"
        :viewer="viewer"
        :enabled="countryPickMode"
        @select="onCountrySelect"
      />

      <div class="hud-top">
        <ObjectSearch ref="objectSearchRef" class="hud-search" />
      </div>
      <div class="hud-clock-wrap" :style="clockWrapStyle">
        <button
          type="button"
          class="gotham-mono clock hud-clock"
          :class="{ scrub: mission.isScrubbing, open: clockMenuOpen }"
          :title="t('mission.clockToggleHint')"
          :aria-expanded="clockMenuOpen"
          @click.stop="toggleClockMenu"
        >
          <span v-if="mission.isScrubbing" class="scrub-tag">SCRUB</span>
          {{ mission.displayLabel }}
        </button>
        <MissionClockBar v-if="clockMenuOpen" @close="clockMenuOpen = false" />
      </div>
      <!-- Compact Cesium-style tool rail (icon-only). Page nav stays in AppShell rail. -->
      <div
        v-if="showChipBar"
        class="hud-chip-bar"
        :class="{ 'beside-overlays': overlaysOpen }"
        :style="chipBarStyle"
        role="toolbar"
        :aria-label="t('globe.tools')"
      >
        <button
          type="button"
          class="hud-chip"
          :title="t('globe.home')"
          :aria-label="t('globe.home')"
          @click="flyHome"
        >
          <svg class="hud-chip-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 3.1 2.8 10.5h2.4V20.2h5.1v-5.6h3.4v5.6h5.1V10.5h2.4L12 3.1zm1.7 5.6h-3.4V7.2c0-.9.7-1.6 1.7-1.6s1.7.7 1.7 1.6v1.5z"
            />
          </svg>
        </button>
        <button
          type="button"
          class="hud-chip"
          :title="sceneModeTitle"
          :aria-label="sceneModeTitle"
          @click="cycleSceneMode"
        >
          <!-- Cesium official SceneModePicker glyphs (3D / 2D / Columbus) -->
          <svg class="hud-chip-ico" viewBox="0 0 64 64" aria-hidden="true">
            <path :d="sceneModeIconPath" fill="currentColor" />
          </svg>
        </button>
        <button
          v-if="!overlaysOpen"
          type="button"
          class="hud-chip"
          :title="t('overlays.open')"
          :aria-label="t('overlays.layers')"
          @click="overlaysOpen = true"
        >
          <svg class="hud-chip-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 3.5 3.5 8 12 12.5 20.5 8 12 3.5Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path
              d="M3.5 12 12 16.5 20.5 12"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path
              d="M3.5 16 12 20.5 20.5 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <button
          v-if="!explorerOpen"
          type="button"
          class="hud-chip"
          :title="t('explorer.open')"
          :aria-label="t('explorer.chip')"
          @click="explorerOpen = true"
        >
          <svg class="hud-chip-ico" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="4" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.4" />
            <rect x="13" y="4" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.4" />
            <rect x="4" y="13" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.4" />
            <rect x="13" y="13" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.4" />
          </svg>
        </button>
        <button
          v-if="!alerts.panelOpen"
          type="button"
          class="hud-chip"
          :title="t('alertsFeed.open')"
          :aria-label="t('alertsFeed.chip')"
          @click="cop.open('alerts')"
        >
          <svg class="hud-chip-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 4.5 19 18H5L12 4.5Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path d="M12 10v4M12 16.2v.3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
          </svg>
        </button>
        <button
          v-if="!modulesOpen"
          type="button"
          class="hud-chip"
          :title="t('modules.open')"
          :aria-label="t('modules.chip')"
          @click="modulesOpen = true"
        >
          <svg class="hud-chip-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
            />
          </svg>
        </button>
        <button
          v-if="!investigation.open"
          type="button"
          class="hud-chip"
          :title="t('investigation.open')"
          :aria-label="t('investigation.chip')"
          @click="openInvestigation"
        >
          <svg class="hud-chip-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M7 3.5h10v17H7zM10 7h4M10 11h4M10 15h2.5"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
            />
          </svg>
          <span v-if="investigation.count" class="chip-badge">{{ investigation.count }}</span>
        </button>
        <button
          type="button"
          class="hud-chip"
          :class="{ active: countryPickMode }"
          :title="t('globe.countryPickToggle')"
          :aria-label="t('globe.countryPickChip')"
          :aria-pressed="countryPickMode"
          @click="toggleCountryPickMode"
        >
          <svg class="hud-chip-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 2.5c-3.6 0-6.5 2.9-6.5 6.5 0 4.6 6.5 12.5 6.5 12.5S18.5 13.6 18.5 9c0-3.6-2.9-6.5-6.5-6.5Zm0 9.2a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <button
          type="button"
          class="hud-chip"
          :class="{ active: selectionSet.boxMode }"
          :title="t('boxSelect.toggle')"
          :aria-label="t('boxSelect.chip')"
          :aria-pressed="selectionSet.boxMode"
          @click="selectionSet.boxMode = !selectionSet.boxMode"
        >
          <svg class="hud-chip-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4 4h6v2H6v4H4V4Zm10 0h6v6h-2V6h-4V4ZM4 14h2v4h4v2H4v-6Zm14 0h2v6h-6v-2h4v-4Z"
              fill="currentColor"
            />
          </svg>
        </button>
        <button
          type="button"
          class="hud-chip"
          :class="{ active: geo.panelOpen }"
          :title="t('geoAnalysis.open')"
          :aria-label="t('geoAnalysis.chip')"
          :aria-pressed="geo.panelOpen"
          @click="geo.panelOpen = !geo.panelOpen"
        >
          <svg class="hud-chip-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 2a10 10 0 1 0 10 10h-2a8 8 0 1 1-8-8V2Zm0 4a6 6 0 1 0 6 6h-2a4 4 0 1 1-4-4V6Zm-.5 3.5h1v3.2l2.4 1.4-.5.9-2.9-1.7V9.5Z"
              fill="currentColor"
            />
          </svg>
        </button>
      </div>

      <OverlaysPanel
        :open="overlaysOpen"
        @close="overlaysOpen = false"
      />

      <ObjectExplorer
        :open="explorerOpen"
        :overlays-open="overlaysOpen"
        @close="explorerOpen = false"
      />

      <ModulesPanel
        :open="modulesOpen"
        @close="modulesOpen = false"
        @open-module="onOpenModule"
      />

      <LiveNewsPanel :open="liveNewsOpen" @close="liveNewsOpen = false" />
      <LiveWebcamsPanel :open="liveWebcamsOpen" @close="liveWebcamsOpen = false" />
      <IotTelemetryPanel :open="iot.panelOpen" @close="iot.closePanel()" />
      <TracksPanel :open="tracks.panelOpen" @close="tracks.closePanel()" />
      <AlertsFeedPanel :open="alerts.panelOpen" @close="alerts.closePanel()" />
      <WatchlistPanel />
      <AreasPanel :open="areas.panelOpen" @close="areas.closePanel()" />
      <AiChatPanel :open="ai.panelOpen" @close="ai.closePanel()" />
      <TasksPanel :open="tasksUi.panelOpen" @close="tasksUi.closePanel()" />
      <GeoAnalysisPanel :open="geo.panelOpen" @close="geo.closePanel()" />
      <AlertToastStack />
      <WatchToastStack />

      <InvestigationDrawer />
      <SelectionSetPanel />
      <BoxSelectLayer v-if="viewer" :viewer="viewer" />

      <RightDockHost @close-intel="clearCountry" />
      <FloatTabHost @close-intel="clearCountry" />

      <CountryIntelPanel
        :open="intelOpen"
        :profile="intelProfile"
        @close="clearCountry"
        @clear="clearCountry"
        @locate="locateSelectedCountry"
      />

      <ObjectPanel
        dockable
        :open="selectedObject.open"
        :object-id="selectedObject.objectId"
        :alias-scheme="selectedObject.aliasScheme"
        :alias-value="selectedObject.aliasValue"
        :fallback-title="selectedObject.fallbackTitle"
        @close="selectedObject.close()"
        @navigate="onObjectNavigate"
      />
      <LinkAnalysisPanel />
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import * as Cesium from 'cesium';
import { useI18n } from '@/composables/useI18n';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import ObjectSearch from '@/components/ObjectSearch.vue';
import ObjectPanel from '@/components/ObjectPanel.vue';
import ObjectTrackLayer from '@/components/ObjectTrackLayer.vue';
import BufferRingLayer from '@/components/BufferRingLayer.vue';
import GeoResultsLayer from '@/components/GeoResultsLayer.vue';
import LinkAnalysisLayer from '@/components/LinkAnalysisLayer.vue';
import LinkAnalysisPanel from '@/components/LinkAnalysisPanel.vue';
import GeoAnalysisPanel from '@/components/GeoAnalysisPanel.vue';
import ObjectExplorer from '@/components/ObjectExplorer.vue';
import ModulesPanel from '@/components/ModulesPanel.vue';
import LiveNewsPanel from '@/components/LiveNewsPanel.vue';
import LiveWebcamsPanel from '@/components/LiveWebcamsPanel.vue';
import IotTelemetryPanel from '@/components/IotTelemetryPanel.vue';
import TracksPanel from '@/components/TracksPanel.vue';
import AlertsFeedPanel from '@/components/AlertsFeedPanel.vue';
import WatchlistPanel from '@/components/WatchlistPanel.vue';
import AreasPanel from '@/components/AreasPanel.vue';
import AiChatPanel from '@/components/AiChatPanel.vue';
import TasksPanel from '@/components/TasksPanel.vue';
import AlertToastStack from '@/components/AlertToastStack.vue';
import WatchToastStack from '@/components/WatchToastStack.vue';
import InvestigationDrawer from '@/components/InvestigationDrawer.vue';
import SelectionSetPanel from '@/components/SelectionSetPanel.vue';
import BoxSelectLayer from '@/components/BoxSelectLayer.vue';
import { useGeoAnalysisStore } from '@/stores/geoAnalysis';
import { useInvestigationStore } from '@/stores/investigation';
import { useSelectionSetStore } from '@/stores/selectionSet';
import { useIotStore } from '@/stores/iot';
import { useTrackStore } from '@/stores/tracks';
import { useAlertsStore } from '@/stores/alerts';
import { useWatchlistStore } from '@/stores/watchlist';
import { useMissionClockStore } from '@/stores/missionClock';
import { useRightDockStore } from '@/stores/rightDock';
import { useAreasStore } from '@/stores/areas';
import { useAiStore } from '@/stores/ai';
import { useTasksUiStore } from '@/stores/tasksUi';
import { useViewPresetsStore } from '@/stores/viewPresets';
import { useCopUiStore, type CopDrawer } from '@/stores/copUi';
import { isEmptyMapState, type CopViewState } from '@/utils/copView';
import CesiumGlobe from '@/components/CesiumGlobe.vue';
import BasemapController from '@/components/BasemapController.vue';
import AreaLayer from '@/components/AreaLayer.vue';
import CountryPickLayer from '@/components/CountryPickLayer.vue';
import CountryIntelPanel from '@/components/CountryIntelPanel.vue';
import RightDockHost from '@/components/RightDockHost.vue';
import FloatTabHost from '@/components/FloatTabHost.vue';
import OverlaysPanel from '@/components/OverlaysPanel.vue';
import MilitaryBasesLayer from '@/components/MilitaryBasesLayer.vue';
import EarthquakesLayer from '@/components/EarthquakesLayer.vue';
import PortsLayer from '@/components/PortsLayer.vue';
import ChokepointsLayer from '@/components/ChokepointsLayer.vue';
import ShippingLanesLayer from '@/components/ShippingLanesLayer.vue';
import HamRepeatersLayer from '@/components/HamRepeatersLayer.vue';
import InternetOutagesLayer from '@/components/InternetOutagesLayer.vue';
import MeshtasticLayer from '@/components/MeshtasticLayer.vue';
import PipelinesLayer from '@/components/PipelinesLayer.vue';
import FloodsLayer from '@/components/FloodsLayer.vue';
import VolcanoesLayer from '@/components/VolcanoesLayer.vue';
import DustHazeLayer from '@/components/DustHazeLayer.vue';
import SevereStormsLayer from '@/components/SevereStormsLayer.vue';
import SnowIceLayer from '@/components/SnowIceLayer.vue';
import UnderseaCablesLayer from '@/components/UnderseaCablesLayer.vue';
import HeatColdLayer from '@/components/HeatColdLayer.vue';
import OsintEventsLayer from '@/components/OsintEventsLayer.vue';
import GpsInterferenceLayer from '@/components/GpsInterferenceLayer.vue';
import DisplacementEventsLayer from '@/components/DisplacementEventsLayer.vue';
import MissionClockBar from '@/components/MissionClockBar.vue';
import FirmsFiresLayer from '@/components/FirmsFiresLayer.vue';
import WeatherRadarLayer from '@/components/WeatherRadarLayer.vue';
import LiveVesselsLayer from '@/components/LiveVesselsLayer.vue';
import LiveAircraftLayer from '@/components/LiveAircraftLayer.vue';
import CelestrakSatellitesLayer from '@/components/CelestrakSatellitesLayer.vue';
import IssTrackerLayer from '@/components/IssTrackerLayer.vue';
import NuclearFacilitiesLayer from '@/components/NuclearFacilitiesLayer.vue';
import BorderWaitTimesLayer from '@/components/BorderWaitTimesLayer.vue';
import DayNightLayer from '@/components/DayNightLayer.vue';
import { countryBbox, type CountryHit } from '@/utils/countryPick';
import { publicUrl } from '@/utils/publicUrl';
import {
  sceneModePath,
  type SceneModeKey,
} from '@/utils/cesiumSceneModeIcons';
import type { CountryIntelProfile } from '@/types/countryIntel';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const selectedObject = useSelectedObjectStore();
const investigation = useInvestigationStore();
const viewPresets = useViewPresetsStore();
const autoRestoreCaseId = ref<string | null>(null);
const selectionSet = useSelectionSetStore();
const iot = useIotStore();
const tracks = useTrackStore();
const alerts = useAlertsStore();
const watchlist = useWatchlistStore();
const mission = useMissionClockStore();
const rightDock = useRightDockStore();
const clockMenuOpen = ref(false);

/** Keep UTC clock clear of the right dock. */
const clockWrapStyle = computed(() => {
  let rightPx = 16;
  if (rightDock.hasDocked) {
    const dockW = rightDock.contentExpanded
      ? rightDock.widthPx + rightDock.tabStripPx
      : rightDock.tabStripPx;
    rightPx = Math.max(rightPx, dockW + 20);
  }
  return { right: `${rightPx}px` };
});

const cesiumGlobeRef = ref<{
  flyHome: () => void;
  cycleSceneMode: () => void;
  setSceneMode: (key: SceneModeKey) => void;
} | null>(null);

const sceneModeKey = ref<SceneModeKey>('3d');
const sceneModeIconPath = computed(() => sceneModePath(sceneModeKey.value));
const sceneModeTitle = computed(() => {
  if (sceneModeKey.value === '2d') return t('globe.sceneMode2d');
  if (sceneModeKey.value === 'cv') return t('globe.sceneModeCv');
  return t('globe.sceneMode3d');
});

let morphCompleteRemover: (() => void) | null = null;

function syncSceneModeFromViewer() {
  const v = viewer.value;
  if (!v || v.isDestroyed?.()) return;
  const CesiumAny = Cesium as any;
  const mode = v.scene.mode;
  // Ignore MORPHING — wait for morphComplete.
  if (mode === CesiumAny.SceneMode.MORPHING) return;
  if (mode === CesiumAny.SceneMode.SCENE2D) sceneModeKey.value = '2d';
  else if (mode === CesiumAny.SceneMode.COLUMBUS_VIEW) sceneModeKey.value = 'cv';
  else sceneModeKey.value = '3d';
  viewPresets.setSceneModeKey(sceneModeKey.value);
}

function flyHome() {
  cesiumGlobeRef.value?.flyHome();
}

function cycleSceneMode() {
  cesiumGlobeRef.value?.cycleSceneMode();
}

function setSceneMode(key: SceneModeKey) {
  cesiumGlobeRef.value?.setSceneMode(key);
}

function toggleClockMenu() {
  clockMenuOpen.value = !clockMenuOpen.value;
  if (clockMenuOpen.value) mission.openPanel();
  else mission.closePanel();
}
const areas = useAreasStore();
const ai = useAiStore();
const tasksUi = useTasksUiStore();
const geo = useGeoAnalysisStore();
const cop = useCopUiStore();
const C = Cesium as any;

const viewer = ref<any>(null);
const selectedCountry = ref<CountryHit | null>(null);
const countryPickRef = ref<InstanceType<typeof CountryPickLayer> | null>(null);
/** Off by default — clicking the globe should not steal clicks from aircraft/ports. */
const countryPickMode = ref(false);
const intelOpen = ref(false);
const overlaysOpen = ref(false);
const explorerOpen = ref(false);
const modulesOpen = ref(false);
const liveNewsOpen = ref(false);
const liveWebcamsOpen = ref(false);
const intelTemplate = ref<CountryIntelProfile | null>(null);
const intelProfile = ref<CountryIntelProfile | null>(null);
let missionTickTimer: number | undefined;

/** Match OverlaysPanel physical width so the chip bar sits flush beside it. */
const OVERLAYS_PANEL_WIDTH_PX = 490;
const overlaysPanelCssWidth = ref(Math.round(OVERLAYS_PANEL_WIDTH_PX / (window.devicePixelRatio || 1)));

function syncOverlaysPanelCssWidth() {
  overlaysPanelCssWidth.value = Math.round(OVERLAYS_PANEL_WIDTH_PX / (window.devicePixelRatio || 1));
}

const showChipBar = computed(
  () =>
    !overlaysOpen.value ||
    !explorerOpen.value ||
    !modulesOpen.value ||
    !iot.panelOpen ||
    !tracks.panelOpen ||
    !alerts.panelOpen ||
    !areas.panelOpen ||
    !ai.panelOpen ||
    !tasksUi.panelOpen ||
    !investigation.open
);

const objectSearchRef = ref<InstanceType<typeof ObjectSearch> | null>(null);

async function openInvestigation() {
  cop.closeDrawers();
  investigation.open = true;
  const caseId = String(route.query.caseId || '');
  if (caseId) {
    await investigation.switchTo(caseId);
  } else {
    await investigation.ensureActive();
  }
  await investigation.loadList();
}

function closeAllHud() {
  overlaysOpen.value = false;
  explorerOpen.value = false;
  modulesOpen.value = false;
  liveNewsOpen.value = false;
  liveWebcamsOpen.value = false;
  intelOpen.value = false;
  investigation.open = false;
  selectionSet.boxMode = false;
  selectedObject.close();
  clockMenuOpen.value = false;
  mission.closePanel();
  geo.closePanel();
  geo.clearAll();
  cop.closeDrawers();
}

function onGlobeKeydown(ev: KeyboardEvent) {
  const target = ev.target as HTMLElement | null;
  const tag = target?.tagName?.toLowerCase();
  const typing =
    tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;

  if (ev.key === 'Escape') {
    closeAllHud();
    return;
  }
  if (typing) return;

  if (ev.key === '/' || (ev.key === 'k' && (ev.ctrlKey || ev.metaKey))) {
    ev.preventDefault();
    objectSearchRef.value?.focus?.();
    return;
  }

  if (ev.key === '1') {
    ev.preventDefault();
    overlaysOpen.value = !overlaysOpen.value;
  } else if (ev.key === '2') {
    ev.preventDefault();
    explorerOpen.value = !explorerOpen.value;
  } else if (ev.key === '3') {
    ev.preventDefault();
    cop.open('alerts');
  } else if (ev.key === '4') {
    ev.preventDefault();
    void openInvestigation();
  } else if (ev.key === '5') {
    ev.preventDefault();
    modulesOpen.value = !modulesOpen.value;
  } else if (ev.key === '6') {
    ev.preventDefault();
    cop.open('tasks');
  } else if (ev.key === '7') {
    ev.preventDefault();
    geo.panelOpen = !geo.panelOpen;
  } else if (ev.key === 'b' || ev.key === 'B') {
    ev.preventDefault();
    selectionSet.boxMode = !selectionSet.boxMode;
  }
}

const chipBarStyle = computed(() =>
  overlaysOpen.value ? { left: `${16 + overlaysPanelCssWidth.value + 10}px` } : undefined
);

type ModuleId =
  | 'live_feed'
  | 'live_webcams'
  | 'telemetry'
  | 'tracks'
  | 'alerts'
  | 'areas'
  | 'ai'
  | 'tasks'
  | 'watchlist'
  | 'geo_analysis';

function onOpenModule(id: ModuleId) {
  modulesOpen.value = false;
  if (id === 'live_feed') {
    cop.closeDrawers();
    liveNewsOpen.value = true;
    liveWebcamsOpen.value = false;
    return;
  }
  if (id === 'live_webcams') {
    cop.closeDrawers();
    liveWebcamsOpen.value = true;
    liveNewsOpen.value = false;
    return;
  }
  if (id === 'geo_analysis') {
    liveNewsOpen.value = false;
    liveWebcamsOpen.value = false;
    geo.openPanel();
    return;
  }
  liveNewsOpen.value = false;
  liveWebcamsOpen.value = false;
  if (id === 'telemetry') {
    cop.open('iot');
    return;
  }
  cop.open(id as CopDrawer);
}

/** Deep-link / rail entries open COP drawers without leaving the globe. */
function watchPanelQuery(
  key: string,
  open: () => void,
  isOpen: () => boolean,
  closeQuery: () => void
) {
  watch(
    () => route.query[key],
    (flag) => {
      if (flag === '1' || flag === 'true') open();
    },
    { immediate: true }
  );
  watch(isOpen, (on) => {
    if (!on && route.query[key] != null) closeQuery();
  });
}

function stripQueryKey(key: string) {
  if (route.query[key] == null) return;
  const q = { ...route.query };
  delete q[key];
  void router.replace({ path: '/globe', query: q });
}

watchPanelQuery('iot', () => cop.open('iot'), () => iot.panelOpen, () => stripQueryKey('iot'));
watchPanelQuery('alerts', () => cop.open('alerts'), () => alerts.panelOpen, () => stripQueryKey('alerts'));
watchPanelQuery('watchlist', () => cop.open('watchlist'), () => watchlist.panelOpen, () => stripQueryKey('watchlist'));
watchPanelQuery('areas', () => cop.open('areas'), () => areas.panelOpen, () => stripQueryKey('areas'));
watchPanelQuery('ai', () => cop.open('ai'), () => ai.panelOpen, () => stripQueryKey('ai'));
watchPanelQuery('tracks', () => cop.open('tracks'), () => tracks.panelOpen, () => stripQueryKey('tracks'));
watchPanelQuery('tasks', () => cop.open('tasks'), () => tasksUi.panelOpen, () => stripQueryKey('tasks'));
watchPanelQuery('geo', () => geo.openPanel(), () => geo.panelOpen, () => stripQueryKey('geo'));
watchPanelQuery(
  'case',
  () => {
    void openInvestigation();
  },
  () => investigation.open,
  () => {
    stripQueryKey('case');
    stripQueryKey('caseId');
  }
);

watch(
  () => selectionSet.revision,
  () => {
    if (selectionSet.count > 0) explorerOpen.value = true;
  }
);

// Share link: /globe?caseId=<uuid> (with or without case=1)
watch(
  () => route.query.caseId,
  async (id) => {
    if (typeof id !== 'string' || !id) return;
    if (investigation.active?.id === id && investigation.open) return;
    await investigation.switchTo(id);
    investigation.open = true;
    await investigation.loadList();
  }
);

// Shared COP view: /globe?viewId=<uuid>
watch(
  () => route.query.viewId,
  async (id) => {
    if (typeof id !== 'string' || !id) return;
    if (!viewer.value) return;
    const ok = await viewPresets.loadSharedViewById(id);
    if (ok) stripQueryKey('viewId');
  },
  { immediate: true }
);

/** Restore investigation COP snapshot when switching cases. */
watch(
  () => investigation.active?.id,
  () => {
    tryRestoreActiveCaseMap();
  }
);

function tryRestoreActiveCaseMap() {
  const id = investigation.active?.id;
  if (!id || !viewer.value) return;
  if (autoRestoreCaseId.value === id) return;
  const state = investigation.active?.mapState as CopViewState | undefined;
  if (isEmptyMapState(state)) return;
  autoRestoreCaseId.value = id;
  viewPresets.apply(state, true);
}

function onViewerReady(v: any) {
  viewer.value = v;
  morphCompleteRemover?.();
  morphCompleteRemover = null;
  syncSceneModeFromViewer();
  viewPresets.registerViewer(v, {
    getSceneMode: () => sceneModeKey.value,
    setSceneMode,
  });
  tryRestoreActiveCaseMap();
  const viewId = String(route.query.viewId || '');
  if (viewId) {
    void viewPresets.loadSharedViewById(viewId).then((ok) => {
      if (ok) stripQueryKey('viewId');
    });
  }
  const onMorphDone = () => syncSceneModeFromViewer();
  v.scene.morphComplete.addEventListener(onMorphDone);
  morphCompleteRemover = () => {
    try {
      v.scene.morphComplete.removeEventListener(onMorphDone);
    } catch {
      // ignore
    }
  };
}

async function loadKoreaTemplate() {
  if (intelTemplate.value) return intelTemplate.value;
  const res = await fetch(publicUrl('data/country-intel-kr.json'));
  if (!res.ok) throw new Error('Failed to load country intel template');
  intelTemplate.value = (await res.json()) as CountryIntelProfile;
  return intelTemplate.value;
}

function buildProfileForCountry(country: CountryHit): CountryIntelProfile | null {
  const base = intelTemplate.value;
  if (!base) return null;
  const iso2 = (country.iso2 || '').toUpperCase();
  const iso3 = (country.iso3 || '').toUpperCase();
  return {
    ...base,
    identity: {
      ...base.identity,
      name: country.name,
      iso2: iso2 || base.identity.iso2,
      iso3: iso3 || base.identity.iso3,
    },
  };
}

async function onCountrySelect(country: CountryHit | null) {
  selectedCountry.value = country;
  if (!country) {
    intelOpen.value = false;
    intelProfile.value = null;
    return;
  }
  try {
    await loadKoreaTemplate();
    intelProfile.value = buildProfileForCountry(country);
    intelOpen.value = true;
  } catch (err) {
    console.warn(err);
  }
}

function toggleCountryPickMode() {
  countryPickMode.value = !countryPickMode.value;
  if (!countryPickMode.value) {
    clearCountry();
  }
}

function clearCountry() {
  selectedCountry.value = null;
  intelOpen.value = false;
  intelProfile.value = null;
  (countryPickRef.value as any)?.clear?.();
}

/** Fly camera to the currently selected country's bounds. */
function locateSelectedCountry() {
  const hit = selectedCountry.value;
  const v = viewer.value;
  if (!hit || !v || v.isDestroyed?.()) return;
  const box = countryBbox(hit.feature);
  if (!box) return;
  let [minLon, minLat, maxLon, maxLat] = box;
  // Antimeridian / huge spans: fall back to bbox center.
  if (maxLon - minLon > 180) {
    const lon = (minLon + maxLon) / 2;
    const lat = (minLat + maxLat) / 2;
    flyToObject(lat, lon, 2.8e6);
    return;
  }
  // Pad slightly so borders aren't flush to the viewport edge.
  const padLon = Math.max(0.5, (maxLon - minLon) * 0.08);
  const padLat = Math.max(0.5, (maxLat - minLat) * 0.08);
  minLon = Math.max(-180, minLon - padLon);
  maxLon = Math.min(180, maxLon + padLon);
  minLat = Math.max(-85, minLat - padLat);
  maxLat = Math.min(85, maxLat + padLat);
  try {
    v.camera.flyTo({
      destination: C.Rectangle.fromDegrees(minLon, minLat, maxLon, maxLat),
      duration: 0.75,
    });
  } catch {
    const lon = (minLon + maxLon) / 2;
    const lat = (minLat + maxLat) / 2;
    flyToObject(lat, lon, 2.8e6);
  }
}

function onObjectNavigate(id: string, title?: string) {
  selectedObject.navigateTo(id, { title });
}

function flyToObject(lat: number, lng: number, height = 4.5e5) {
  const v = viewer.value;
  if (!v || v.isDestroyed?.()) return;
  try {
    // Short hop — long flyTo + vessel cull used to lock the main thread.
    v.camera.flyTo({
      destination: C.Cartesian3.fromDegrees(lng, lat, height),
      duration: 0.55,
    });
  } catch {
    // ignore
  }
}

watch(
  () => selectedObject.flyTo,
  (pos) => {
    if (!pos) return;
    flyToObject(pos.lat, pos.lng);
    selectedObject.clearFlyTo();
  }
);

onMounted(() => {
  mission.tickWallClock();
  missionTickTimer = window.setInterval(() => mission.tickWallClock(), 1000);
  syncOverlaysPanelCssWidth();
  window.addEventListener('resize', syncOverlaysPanelCssWidth);
  window.addEventListener('keydown', onGlobeKeydown);
  loadKoreaTemplate().catch(() => undefined);
});

onBeforeUnmount(() => {
  morphCompleteRemover?.();
  morphCompleteRemover = null;
  viewer.value = null;
  if (missionTickTimer != null) window.clearInterval(missionTickTimer);
  window.removeEventListener('resize', syncOverlaysPanelCssWidth);
  window.removeEventListener('keydown', onGlobeKeydown);
});
</script>

<style scoped>
.globe-page {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}

.globe-stage {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
}

.hud-chip-bar {
  position: absolute;
  top: 12px;
  left: 16px;
  z-index: 26;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  pointer-events: auto;
}

.hud-chip {
  position: relative;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: 0;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(48, 51, 54, 0.92);
  color: #edffff;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
  flex: 0 0 auto;
}

.hud-chip:hover,
.hud-chip.active {
  border-color: rgba(0, 255, 157, 0.55);
  color: #ffffff;
  background: rgba(58, 63, 68, 0.95);
}

.hud-chip.active {
  background: rgba(0, 255, 157, 0.14);
  color: #00ff9d;
}

.hud-chip:focus-visible {
  outline: 1px solid rgba(0, 255, 157, 0.7);
  outline-offset: 1px;
}

.hud-chip-ico {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.chip-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  min-width: 14px;
  height: 14px;
  padding: 0 0.22rem;
  border-radius: 7px;
  background: rgba(0, 255, 157, 0.92);
  color: #06140f;
  font-size: 9px;
  font-weight: 700;
  font-family: var(--font-mono, monospace);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  pointer-events: none;
}

.hud-top {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  width: min(380px, calc(100vw - 420px));
  display: flex;
  justify-content: center;
  align-items: center;
  pointer-events: none;
  z-index: 20;
}

.hud-search {
  pointer-events: auto;
  width: 100%;
  display: flex;
  justify-content: center;
  z-index: 4;
}

.hud-clock-wrap {
  position: absolute;
  top: 18px;
  right: 16px;
  z-index: 100;
  pointer-events: auto;
}

.hud-clock {
  position: relative;
  white-space: nowrap;
  letter-spacing: 0.04em;
  border: 1px solid transparent;
  background: rgba(12, 14, 18, 0.55);
  color: inherit;
  font: inherit;
  padding: 0.2rem 0.45rem;
  border-radius: 4px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.hud-clock:hover {
  border-color: rgba(255, 255, 255, 0.22);
  background: rgba(12, 14, 18, 0.75);
}

.hud-clock.open {
  border-color: rgba(0, 255, 157, 0.45);
  background: rgba(12, 14, 18, 0.88);
  color: #d8ffe8;
}

.hud-clock.scrub {
  border-color: rgba(212, 160, 23, 0.55);
  color: #e8d4a8;
}

.hud-clock:focus-visible {
  outline: 1px solid rgba(0, 255, 157, 0.55);
  outline-offset: 2px;
}

.scrub-tag {
  font-size: 9px;
  letter-spacing: 0.1em;
  padding: 0.1rem 0.3rem;
  border: 1px solid rgba(212, 160, 23, 0.45);
  border-radius: 2px;
  color: #d4a017;
}

.clock {
  font-size: 11px;
  color: rgba(232, 226, 210, 0.75);
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.65);
}
</style>
