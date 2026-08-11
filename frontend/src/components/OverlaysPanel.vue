<template>
  <aside
    v-if="open" v-draggable-panel
    class="overlays"
    role="dialog"
    :aria-label="t('overlays.title')"
    :style="panelStyle"
  >
    <header class="ov-head">
      <div class="ov-title">
        <span class="ico" aria-hidden="true">☰</span>
        <span>{{ t('overlays.title') }}</span>
      </div>
      <div class="ov-head-right">
        <button type="button" class="close" :title="t('overlays.close')" @click="emit('close')">✕</button>
      </div>
    </header>

    <section class="presets">
      <div class="sec-label">
        <span>{{ t('presets.title') }}</span>
      </div>
      <div class="preset-row">
        <input
          v-model="presetName"
          type="text"
          class="preset-name"
          :placeholder="t('presets.namePh')"
          @keydown.enter.prevent="savePreset"
        />
        <select v-model="presetVisibility" class="preset-vis" :title="t('presets.visibility')">
          <option value="private">private</option>
          <option value="shared">shared</option>
          <option value="org">org</option>
        </select>
        <button type="button" class="preset-btn" :disabled="viewPresets.serverBusy" @click="saveServer">
          {{ t('presets.saveServer') }}
        </button>
        <button type="button" class="preset-btn ghost" @click="savePreset">
          {{ t('presets.saveLocal') }}
        </button>
      </div>
      <p v-if="presetMsg" class="preset-msg" :class="{ err: presetErr }">{{ presetMsg }}</p>

      <div class="preset-group-label gotham-mono">{{ t('presets.server') }}</div>
      <ul v-if="viewPresets.serverViews.length" class="preset-list">
        <li v-for="p in viewPresets.serverViews" :key="p.id">
          <button type="button" class="preset-load" :title="p.updatedAt" @click="loadPreset(p.id)">
            {{ p.name }}
            <span class="preset-tag">{{ p.visibility }}</span>
          </button>
          <button
            type="button"
            class="preset-del"
            :title="t('presets.copyLink')"
            @click="copyViewLink(p.id)"
          >
            ↗
          </button>
          <button
            v-if="p.myAccess === 'owner'"
            type="button"
            class="preset-del"
            :title="t('presets.remove')"
            @click="viewPresets.removeServerPreset(p.id)"
          >
            ×
          </button>
        </li>
      </ul>
      <p v-else class="preset-empty">{{ t('presets.serverEmpty') }}</p>

      <div class="preset-group-label gotham-mono">{{ t('presets.local') }}</div>
      <ul v-if="viewPresets.presets.length" class="preset-list">
        <li v-for="p in viewPresets.presets" :key="p.id">
          <button type="button" class="preset-load" :title="p.createdAt" @click="loadPreset(p.id)">
            {{ p.name }}
          </button>
          <button
            type="button"
            class="preset-del"
            :title="t('presets.remove')"
            @click="viewPresets.removePreset(p.id)"
          >
            ×
          </button>
        </li>
      </ul>
      <p v-else class="preset-empty">{{ t('presets.empty') }}</p>
    </section>

    <section class="basemap">
      <button
        type="button"
        class="basemap-head"
        :aria-expanded="baseMapOpen"
        @click="baseMapOpen = !baseMapOpen"
      >
        <div class="sec-label">
          <span class="ico" aria-hidden="true">▤</span>
          <span>{{ t('overlays.basemap') }}</span>
        </div>
        <div class="basemap-toggle">
          <span class="basemap-current gotham-mono">{{ overlaysStore.baseMap }}</span>
          <span class="basemap-caret" :class="{ open: baseMapOpen }" aria-hidden="true">▼</span>
        </div>
      </button>

      <div v-show="baseMapOpen" class="basemap-body">
        <nav class="basemap-cats">
          <button
            v-for="c in baseMapCats"
            :key="c"
            type="button"
            class="basemap-cat"
            :class="{ active: activeBaseCat === c }"
            @click="activeBaseCat = c"
          >
            {{ t(`cat.${c}`) }}
          </button>
        </nav>
        <div class="basemap-grid">
          <button
            v-for="m in filteredBaseMaps"
            :key="m.id"
            type="button"
            class="basemap-card"
            :class="[m.tone, { selected: overlaysStore.baseMap === m.id }]"
            @click="overlaysStore.setBaseMap(m.id)"
          >
            <span class="bm-cat">{{ t(`cat.${m.cat}`) }}</span>
            <strong class="bm-name">{{ m.id }}</strong>
          </button>
        </div>
      </div>
    </section>

    <div class="search-wrap">
      <input
        v-model="query"
        type="search"
        class="search"
        :placeholder="t('overlays.search')"
      />
    </div>

    <nav class="cats">
      <button
        v-for="c in categories"
        :key="c"
        type="button"
        class="cat"
        :class="{ active: activeCat === c }"
        @click="activeCat = c"
      >
        {{ t(`cat.${c}`) }}
      </button>
    </nav>

    <div class="layer-scroll">
      <div class="layer-grid">
        <article
          v-for="layer in filteredLayers"
          :key="layer.id"
          class="layer-card"
          :class="{ on: layer.enabled, stub: isStubLayer(layer.id) }"
          :title="isStubLayer(layer.id) ? t('overlays.stubHint') : undefined"
        >
          <div class="card-top">
            <span class="layer-name">{{ layerLabel(layer.id) }}</span>
            <span v-if="isStubLayer(layer.id)" class="stub-badge">{{ t('overlays.stub') }}</span>
          </div>
          <div class="card-bottom">
            <button
              type="button"
              class="check"
              :class="{ checked: layer.enabled }"
              :disabled="isStubLayer(layer.id)"
              :title="
                isStubLayer(layer.id)
                  ? t('overlays.stubHint')
                  : layer.enabled
                    ? t('overlays.disable')
                    : t('overlays.enable')
              "
              @click="toggleLayer(layer)"
            >
              <i v-if="layer.enabled" />
            </button>
            <button
              type="button"
              class="gear"
              :title="t('overlays.settings')"
              @click.stop="openLayerSettings(layer)"
            >
              ☰
            </button>
          </div>
        </article>
      </div>
    </div>

    <MilitaryBaseLayerSettings v-if="overlaysStore.settingsLayerId === 'bases'" />
    <EarthquakeLayerSettings v-else-if="overlaysStore.settingsLayerId === 'quakes'" />
    <VolcanoLayerSettings v-else-if="overlaysStore.settingsLayerId === 'volcanoes'" />
    <DisplacementLayerSettings v-else-if="overlaysStore.settingsLayerId === 'displace'" />
    <ShippingLaneLayerSettings v-else-if="overlaysStore.settingsLayerId === 'shipping'" />
    <InternetOutageLayerSettings v-else-if="overlaysStore.settingsLayerId === 'outages'" />
    <NuclearFacilityLayerSettings v-else-if="overlaysStore.settingsLayerId === 'nuclear'" />
    <UnderseaCableLayerSettings v-else-if="overlaysStore.settingsLayerId === 'cables'" />
    <IssLayerSettings v-else-if="overlaysStore.settingsLayerId === 'iss'" />
    <DustHazeLayerSettings v-else-if="overlaysStore.settingsLayerId === 'dust'" />
    <HeatColdLayerSettings v-else-if="overlaysStore.settingsLayerId === 'heat'" />
    <SnowIceLayerSettings v-else-if="overlaysStore.settingsLayerId === 'snow'" />
    <GpsInterferenceLayerSettings v-else-if="overlaysStore.settingsLayerId === 'gps'" />
    <FirmsFireLayerSettings v-else-if="overlaysStore.settingsLayerId === 'firms'" />
    <WeatherRadarLayerSettings v-else-if="overlaysStore.settingsLayerId === 'radar'" />
    <GlobalPortsLayerSettings v-else-if="overlaysStore.settingsLayerId === 'ports'" />
    <ChokepointLayerSettings v-else-if="overlaysStore.settingsLayerId === 'choke'" />
    <HamRepeaterLayerSettings v-else-if="overlaysStore.settingsLayerId === 'ham'" />
    <MeshtasticLayerSettings v-else-if="overlaysStore.settingsLayerId === 'mesh'" />
    <PipelineLayerSettings v-else-if="overlaysStore.settingsLayerId === 'pipelines'" />
    <BorderWaitLayerSettings v-else-if="overlaysStore.settingsLayerId === 'border'" />
    <FloodsLayerSettings v-else-if="overlaysStore.settingsLayerId === 'floods'" />
    <SevereStormsLayerSettings v-else-if="overlaysStore.settingsLayerId === 'storms'" />
    <SatellitesLayerSettings v-else-if="overlaysStore.settingsLayerId === 'sats'" />
    <AircraftLayerSettings v-else-if="overlaysStore.settingsLayerId === 'aircraft'" />
    <VesselLayerSettings v-else-if="overlaysStore.settingsLayerId === 'vessels'" />

    <div
      v-else-if="overlaysStore.settingsLayerId"
      class="layer-settings stub"
    >
      <header class="stub-head">
        <span>{{ t('overlays.settingsTitle') }}</span>
        <button type="button" class="close" @click="overlaysStore.closeSettings()">✕</button>
      </header>
      <p class="stub-msg">{{ t('overlays.settingsSoon') }}</p>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { useOverlaysStore } from '@/stores/overlays';
import { useViewPresetsStore } from '@/stores/viewPresets';
import { useI18n } from '@/composables/useI18n';
import MilitaryBaseLayerSettings from '@/components/MilitaryBaseLayerSettings.vue';
import EarthquakeLayerSettings from '@/components/EarthquakeLayerSettings.vue';
import VolcanoLayerSettings from '@/components/VolcanoLayerSettings.vue';
import DisplacementLayerSettings from '@/components/DisplacementLayerSettings.vue';
import ShippingLaneLayerSettings from '@/components/ShippingLaneLayerSettings.vue';
import InternetOutageLayerSettings from '@/components/InternetOutageLayerSettings.vue';
import NuclearFacilityLayerSettings from '@/components/NuclearFacilityLayerSettings.vue';
import UnderseaCableLayerSettings from '@/components/UnderseaCableLayerSettings.vue';
import IssLayerSettings from '@/components/IssLayerSettings.vue';
import DustHazeLayerSettings from '@/components/DustHazeLayerSettings.vue';
import HeatColdLayerSettings from '@/components/HeatColdLayerSettings.vue';
import SnowIceLayerSettings from '@/components/SnowIceLayerSettings.vue';
import GpsInterferenceLayerSettings from '@/components/GpsInterferenceLayerSettings.vue';
import FirmsFireLayerSettings from '@/components/FirmsFireLayerSettings.vue';
import WeatherRadarLayerSettings from '@/components/WeatherRadarLayerSettings.vue';
import GlobalPortsLayerSettings from '@/components/GlobalPortsLayerSettings.vue';
import ChokepointLayerSettings from '@/components/ChokepointLayerSettings.vue';
import HamRepeaterLayerSettings from '@/components/HamRepeaterLayerSettings.vue';
import MeshtasticLayerSettings from '@/components/MeshtasticLayerSettings.vue';
import PipelineLayerSettings from '@/components/PipelineLayerSettings.vue';
import BorderWaitLayerSettings from '@/components/BorderWaitLayerSettings.vue';
import FloodsLayerSettings from '@/components/FloodsLayerSettings.vue';
import SevereStormsLayerSettings from '@/components/SevereStormsLayerSettings.vue';
import SatellitesLayerSettings from '@/components/SatellitesLayerSettings.vue';
import AircraftLayerSettings from '@/components/AircraftLayerSettings.vue';
import VesselLayerSettings from '@/components/VesselLayerSettings.vue';

defineProps<{ open: boolean }>();
const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { t, locale } = useI18n();

function layerLabel(id: string) {
  void locale.value;
  return t(`layer.${id}`);
}

/** Listed in UI but not yet backed by a Cesium layer. */
const STUB_LAYER_IDS = new Set<string>();

function isStubLayer(id: string) {
  return STUB_LAYER_IDS.has(id);
}

const overlaysStore = useOverlaysStore();
const viewPresets = useViewPresetsStore();
const presetName = ref('');
const presetMsg = ref('');
const presetErr = ref(false);
const presetVisibility = ref<'private' | 'shared' | 'org'>('private');

function savePreset() {
  const row = viewPresets.savePreset(presetName.value);
  if (!row) {
    presetErr.value = true;
    presetMsg.value = t('presets.saveFail');
    return;
  }
  presetErr.value = false;
  presetMsg.value = t('presets.saveOkLocal').replace('{name}', row.name);
  presetName.value = '';
}

async function saveServer() {
  const row = await viewPresets.saveServerPreset(presetName.value, presetVisibility.value);
  if (!row) {
    presetErr.value = true;
    presetMsg.value = t('presets.saveFail');
    return;
  }
  presetErr.value = false;
  const link = viewPresets.lastShareUrl;
  presetMsg.value = link
    ? t('presets.saveOkServerLink').replace('{name}', row.name)
    : t('presets.saveOkServer').replace('{name}', row.name);
  if (link) {
    try {
      await navigator.clipboard.writeText(link);
      presetMsg.value = t('presets.copiedLink').replace('{name}', row.name);
    } catch {
      /* keep saveOkServerLink */
    }
  }
  presetName.value = '';
}

async function copyViewLink(id: string) {
  const url = `${window.location.origin}/globe?viewId=${encodeURIComponent(id)}`;
  try {
    await navigator.clipboard.writeText(url);
    presetErr.value = false;
    presetMsg.value = t('presets.linkCopied');
  } catch {
    presetErr.value = true;
    presetMsg.value = t('presets.linkCopyFail');
  }
}

function loadPreset(id: string) {
  const ok = viewPresets.applyPreset(id);
  presetErr.value = !ok;
  presetMsg.value = ok ? t('presets.loadOk') : t('presets.loadFail');
}

/** Target on-screen size in physical px (matches OS display-scale rulers). */
const CARD_WIDTH_PX = 220;
const CARD_HEIGHT_PX = 60;
const CHECK_SIZE_PX = 12;
const GRID_GAP_PX = 8;
const PANEL_WIDTH_PX = 490;

const panelCssWidth = ref(PANEL_WIDTH_PX);
const cardCssWidth = ref(CARD_WIDTH_PX);
const cardCssHeight = ref(CARD_HEIGHT_PX);
const checkCssSize = ref(CHECK_SIZE_PX);

function syncPanelCssSize() {
  const dpr = window.devicePixelRatio || 1;
  panelCssWidth.value = Math.round(PANEL_WIDTH_PX / dpr);
  cardCssWidth.value = Math.round(CARD_WIDTH_PX / dpr);
  cardCssHeight.value = Math.round(CARD_HEIGHT_PX / dpr);
  checkCssSize.value = Math.round(CHECK_SIZE_PX / dpr);
}

const panelStyle = computed(() => ({
  width: `${panelCssWidth.value}px`,
  minWidth: `${panelCssWidth.value}px`,
  maxWidth: `${panelCssWidth.value}px`,
  '--card-w': `${cardCssWidth.value}px`,
  '--card-h': `${cardCssHeight.value}px`,
  '--check-size': `${checkCssSize.value}px`,
  '--grid-gap': `${Math.round(GRID_GAP_PX / (window.devicePixelRatio || 1))}px`,
}));

onMounted(() => {
  syncPanelCssSize();
  window.addEventListener('resize', syncPanelCssSize);
  void viewPresets.refreshServerViews();
});

onUnmounted(() => {
  window.removeEventListener('resize', syncPanelCssSize);
});

type Cat =
  | 'ALL'
  | 'CONFLICT'
  | 'MILITARY'
  | 'ENVIRO'
  | 'HUMANITARIAN'
  | 'MARITIME'
  | 'INFRA'
  | 'SPACE'
  | 'WEATHER';

interface OverlayLayer {
  id: string;
  name: string;
  cat: Exclude<Cat, 'ALL'>;
  pro?: boolean;
  enabled: boolean;
}

const categories: Cat[] = [
  'ALL',
  'CONFLICT',
  'MILITARY',
  'ENVIRO',
  'HUMANITARIAN',
  'MARITIME',
  'INFRA',
  'SPACE',
  'WEATHER',
];

type BaseCat = 'ALL' | 'DARK' | 'LIGHT' | 'SATELLITE' | 'TERRAIN' | 'STYLISED';

interface BaseMapOption {
  id: string;
  cat: Exclude<BaseCat, 'ALL'>;
  tone: string;
}

const baseMapCats: BaseCat[] = [
  'ALL',
  'DARK',
  'LIGHT',
  'SATELLITE',
  'TERRAIN',
  'STYLISED',
];

const baseMapOptions: BaseMapOption[] = [
  { id: 'BLACKOUT', cat: 'DARK', tone: 'dark' },
  { id: 'STEALTH', cat: 'DARK', tone: 'dark' },
  { id: 'GHOST', cat: 'LIGHT', tone: 'light' },
  { id: 'BONE', cat: 'LIGHT', tone: 'light' },
  { id: 'GRANITE', cat: 'LIGHT', tone: 'light' },
  { id: 'RECON', cat: 'SATELLITE', tone: 'sat' },
  { id: 'CONTOUR', cat: 'TERRAIN', tone: 'terrain' },
  { id: 'ATLAS', cat: 'TERRAIN', tone: 'terrain' },
  { id: 'TOPO', cat: 'TERRAIN', tone: 'terrain' },
  { id: 'TRAVERSE', cat: 'STYLISED', tone: 'style' },
  { id: 'OVERLAND', cat: 'STYLISED', tone: 'style' },
  { id: 'MARITIME', cat: 'STYLISED', tone: 'style' },
  { id: 'FIELDWORK', cat: 'STYLISED', tone: 'style' },
];

const baseMapOpen = ref(false);
const activeBaseCat = ref<BaseCat>('ALL');
const query = ref('');
const activeCat = ref<Cat>('ALL');

const filteredBaseMaps = computed(() => {
  if (activeBaseCat.value === 'ALL') return baseMapOptions;
  return baseMapOptions.filter((m) => m.cat === activeBaseCat.value);
});

const layers = reactive<OverlayLayer[]>([
  { id: 'osint', name: 'OSINT EVENTS', cat: 'CONFLICT', enabled: false },
  { id: 'gps', name: 'GPS INTERFERENCE', cat: 'MILITARY', enabled: false },
  { id: 'bases', name: 'MILITARY BASES', cat: 'MILITARY', enabled: false },
  { id: 'daynight', name: 'DAY / NIGHT', cat: 'SPACE', enabled: false },
  { id: 'quakes', name: 'EARTHQUAKES', cat: 'ENVIRO', enabled: false },
  { id: 'firms', name: 'FIRMS ACTIVE FIRES', cat: 'ENVIRO', enabled: false },
  { id: 'volcanoes', name: 'VOLCANOES', cat: 'ENVIRO', enabled: false },
  { id: 'radar', name: 'WEATHER RADAR', cat: 'WEATHER', enabled: false },
  { id: 'displace', name: 'DISPLACEMENT EVENTS', cat: 'HUMANITARIAN', enabled: false },
  { id: 'ports', name: 'GLOBAL PORTS', cat: 'MARITIME', enabled: false },
  { id: 'vessels', name: 'LIVE VESSELS', cat: 'MARITIME', enabled: false },
  { id: 'aircraft', name: 'LIVE AIRCRAFT', cat: 'MARITIME', enabled: false },
  { id: 'choke', name: 'MARITIME CHOKEPOINTS', cat: 'MARITIME', enabled: false },
  { id: 'shipping', name: 'SHIPPING LANES', cat: 'MARITIME', enabled: false },
  { id: 'ham', name: 'HAM REPEATERS', cat: 'INFRA', enabled: false },
  { id: 'outages', name: 'INTERNET OUTAGES', cat: 'INFRA', enabled: false },
  { id: 'mesh', name: 'MESHTASTIC NODES', cat: 'INFRA', enabled: false },
  { id: 'nuclear', name: 'NUCLEAR FACILITIES', cat: 'MILITARY', enabled: false },
  { id: 'pipelines', name: 'OIL & GAS PIPELINES', cat: 'INFRA', enabled: false },
  { id: 'cables', name: 'UNDERSEA CABLES', cat: 'INFRA', enabled: false },
  { id: 'border', name: 'US BORDER WAIT TIMES', cat: 'INFRA', enabled: false },
  { id: 'iss', name: 'ISS TRACKER', cat: 'SPACE', enabled: false },
  { id: 'sats', name: 'SATELLITES', cat: 'SPACE', enabled: false },
  { id: 'dust', name: 'DUST & HAZE', cat: 'WEATHER', enabled: false },
  { id: 'floods', name: 'FLOODS', cat: 'WEATHER', enabled: false },
  { id: 'heat', name: 'HEAT/COLD (NWS)', cat: 'WEATHER', enabled: false },
  { id: 'storms', name: 'SEVERE STORMS', cat: 'WEATHER', enabled: false },
  { id: 'snow', name: 'SNOW & ICE', cat: 'WEATHER', enabled: false },
]);

const filteredLayers = computed(() => {
  void locale.value;
  const q = query.value.trim().toLowerCase();
  return layers.filter((l) => {
    if (activeCat.value !== 'ALL' && l.cat !== activeCat.value) return false;
    if (!q) return true;
    const label = layerLabel(l.id).toLowerCase();
    return label.includes(q) || l.name.toLowerCase().includes(q) || l.id.includes(q);
  });
});

function toggleLayer(layer: OverlayLayer) {
  if (isStubLayer(layer.id)) return;
  layer.enabled = !layer.enabled;
  overlaysStore.setEnabled(layer.id, layer.enabled);
}

function openLayerSettings(layer: OverlayLayer) {
  if (overlaysStore.settingsLayerId === layer.id) {
    overlaysStore.closeSettings();
    return;
  }
  overlaysStore.openSettings(layer.id);
}

watch(
  () => overlaysStore.enabled,
  (map) => {
    for (const layer of layers) {
      if (map[layer.id] != null) layer.enabled = Boolean(map[layer.id]);
    }
  },
  { deep: true, immediate: true }
);
</script>

<style scoped>
.overlays {
  position: absolute;
  top: 12px;
  left: 16px;
  bottom: 24px;
  box-sizing: border-box;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.85rem 0.85rem 0.65rem;
  background: rgba(12, 14, 18, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.55);
  color: #e8e8e8;
  pointer-events: auto;
  min-height: 0;
}

.ov-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-shrink: 0;
}

.ov-title {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 12px;
  letter-spacing: 0.12em;
  color: #c8c8c8;
  font-weight: 600;
}

.ov-head-right {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
}

.close {
  width: 26px;
  height: 26px;
  border: none;
  background: transparent;
  color: #8a9099;
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  border-radius: 4px;
}

.close:hover {
  color: #e8e8e8;
  background: rgba(255, 255, 255, 0.06);
}

.presets {
  flex-shrink: 0;
  padding: 0.45rem 0 0.55rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  margin-bottom: 0.35rem;
}

.presets .sec-label {
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #6a707a;
  margin-bottom: 0.35rem;
}

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
}

.preset-vis {
  font-size: 10px;
  max-width: 78px;
  background: #0a0c10;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #c8c2b4;
  padding: 0.28rem 0.3rem;
  border-radius: 4px;
}

.preset-btn.ghost {
  opacity: 0.85;
  border-color: rgba(255, 255, 255, 0.18);
  background: transparent;
  color: #c8c2b4;
}

.preset-group-label {
  margin: 0.45rem 0 0.2rem;
  font-size: 9px;
  color: #6a707a;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.preset-tag {
  margin-left: 0.35rem;
  font-size: 9px;
  color: #6a707a;
}

.preset-name {
  flex: 1;
  min-width: 0;
  background: #0a0c10;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #e8e2d2;
  font-size: 11px;
  padding: 0.28rem 0.4rem;
  border-radius: 4px;
}

.preset-btn {
  border: 1px solid rgba(0, 255, 157, 0.4);
  background: rgba(0, 255, 157, 0.1);
  color: #00ff9d;
  font-size: 11px;
  padding: 0.28rem 0.5rem;
  cursor: pointer;
  white-space: nowrap;
  border-radius: 4px;
}

.preset-msg {
  margin: 0.3rem 0 0;
  font-size: 10px;
  color: #5ec8c8;
}

.preset-msg.err {
  color: #e07a5f;
}

.preset-empty {
  margin: 0.35rem 0 0;
  font-size: 10px;
  color: #6a707a;
}

.preset-list {
  list-style: none;
  margin: 0.4rem 0 0;
  padding: 0;
  max-height: 120px;
  overflow: auto;
}

.preset-list li {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.preset-load {
  flex: 1;
  min-width: 0;
  text-align: left;
  border: none;
  background: transparent;
  color: #c5cad3;
  font-size: 11px;
  padding: 0.3rem 0.1rem;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preset-load:hover {
  color: #00ff9d;
}

.preset-del {
  border: none;
  background: transparent;
  color: #6a707a;
  cursor: pointer;
  font-size: 12px;
  padding: 0.2rem 0.35rem;
}

.preset-del:hover {
  color: #e07a5f;
}

.basemap {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  flex-shrink: 0;
}

.basemap-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  color: inherit;
}

.sec-label {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: #7a8088;
}

.ico {
  opacity: 0.75;
  font-size: 12px;
}

.basemap-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.basemap-current {
  font-size: 11px;
  letter-spacing: 0.1em;
  color: #c8c8c8;
}

.basemap-caret {
  display: inline-block;
  font-size: 9px;
  color: #7a8088;
  transition: transform 0.15s ease;
  transform: rotate(0deg);
}

.basemap-caret.open {
  transform: rotate(180deg);
}

.basemap-body {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.basemap-cats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.basemap-cat {
  padding: 0.28rem 0.55rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  background: transparent;
  color: #7a8088;
  font-size: 10px;
  letter-spacing: 0.08em;
  cursor: pointer;
}

.basemap-cat:hover {
  color: #c8c8c8;
  border-color: rgba(255, 255, 255, 0.2);
}

.basemap-cat.active {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.55);
}

.basemap-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.4rem;
}

.basemap-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.2rem;
  min-height: 52px;
  padding: 0.45rem 0.55rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: #161920;
  color: #e8e8e8;
  cursor: pointer;
  text-align: left;
}

.basemap-card.dark {
  background: #12151a;
}

.basemap-card.light {
  background: #1c222b;
}

.basemap-card.sat {
  background: #14201a;
}

.basemap-card.terrain {
  background: #1c1a14;
}

.basemap-card.style {
  background: #171a22;
}

.basemap-card:hover {
  border-color: rgba(255, 255, 255, 0.22);
}

.basemap-card.selected {
  border-color: #00ff9d;
  box-shadow: inset 0 0 0 1px rgba(0, 255, 157, 0.35);
}

.bm-cat {
  font-size: 9px;
  letter-spacing: 0.1em;
  color: #6a707a;
}

.bm-name {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.search-wrap {
  flex-shrink: 0;
}

.search {
  width: 100%;
  padding: 0.55rem 0.7rem;
  background: #161920;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  color: #e8e8e8;
  font-size: 12px;
}

.search::placeholder {
  color: #5a6068;
}

.cats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  flex-shrink: 0;
}

.cat {
  padding: 0.28rem 0.5rem;
  font-size: 10px;
  letter-spacing: 0.08em;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  background: #161920;
  color: #7a8088;
  cursor: pointer;
}

.cat.active {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.55);
  background: rgba(0, 255, 157, 0.06);
}

.cat:hover:not(.active) {
  color: #b0b6be;
  border-color: rgba(255, 255, 255, 0.18);
}

.layer-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  margin: 0 -0.15rem;
  padding: 0 0.15rem 0.25rem;
}

.layer-grid {
  display: grid;
  grid-template-columns: repeat(2, var(--card-w, 220px));
  gap: var(--grid-gap, 8px);
  justify-content: start;
}

.layer-card {
  position: relative;
  width: var(--card-w, 220px);
  min-width: var(--card-w, 220px);
  max-width: var(--card-w, 220px);
  height: var(--card-h, 60px);
  min-height: var(--card-h, 60px);
  max-height: var(--card-h, 60px);
  box-sizing: border-box;
  padding: 0.35rem 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 6px;
  background: #1a1a1a;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.15rem;
  overflow: hidden;
  transition: background-color 0.12s ease;
}

.layer-card:hover {
  background: #2a2a2a;
}

.layer-card.on {
  border-color: rgba(0, 245, 160, 0.4);
  border-left-color: transparent;
  background: #0b1210;
  box-shadow: inset 2px 0 0 #00f5a0;
}

.layer-card.on:hover {
  background: #122018;
}

.layer-card.on .layer-name {
  color: #ffffff;
}

.layer-card.stub {
  opacity: 0.55;
}

.stub-badge {
  flex-shrink: 0;
  font-size: 8px;
  letter-spacing: 0.08em;
  padding: 0.1rem 0.3rem;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 3px;
  color: #8a9098;
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  min-width: 0;
}

.layer-name {
  font-family: Geist, system-ui, -apple-system, 'Segoe UI', sans-serif;
  font-size: 11px;
  font-weight: 100;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #dddddd;
  flex: 1 1 0%;
  min-width: 0;
}

.pro-badge {
  flex-shrink: 0;
  font-size: 9px;
  letter-spacing: 0.08em;
  padding: 0.1rem 0.3rem;
  border-radius: 2px;
  color: #8a9099;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
}

.card-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.check,
.lock,
.gear {
  width: var(--check-size, 12px);
  height: var(--check-size, 12px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: #6a707a;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
}

.check {
  position: relative;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 3px;
  line-height: 0;
}

.check.checked {
  border-color: #00f5a0;
  background: transparent;
}

.check.checked i {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 50%;
  height: 50%;
  margin: 0;
  padding: 0;
  border-radius: 1px;
  background: #00f5a0;
  display: block;
  font-style: normal;
  line-height: 0;
  transform: translate(-50%, -50%);
}

.check:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.lock {
  font-size: 10px;
  opacity: 0.7;
  cursor: not-allowed;
}

.gear {
  font-size: 12px;
  letter-spacing: -0.08em;
}

.gear:hover {
  color: #b0b6be;
}

.layer-settings.stub {
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: #0c0e12;
  padding: 0.55rem 0.65rem 0.7rem;
  box-shadow: inset 3px 0 0 #6a707a;
}

.stub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 0.4rem;
}

.stub-head .close {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: #7a8088;
  cursor: pointer;
}

.stub-msg {
  margin: 0;
  font-size: 11px;
  color: #6a707a;
  line-height: 1.4;
}
</style>
