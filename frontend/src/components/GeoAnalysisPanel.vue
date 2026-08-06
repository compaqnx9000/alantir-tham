<template>
  <aside
    v-if="open"
    v-draggable-panel
    class="geo-panel"
    role="dialog"
    :aria-label="t('geoAnalysis.panelTitle')"
  >
    <header class="gp-head">
      <span class="gotham-label">{{ t('geoAnalysis.panelTitle') }}</span>
      <button type="button" class="close" :title="t('geoAnalysis.close')" @click="emit('close')">
        ✕
      </button>
    </header>

    <div class="gp-body">
      <p class="hint">{{ t('geoAnalysis.hint') }}</p>
      <p class="hint dim">{{ t('geoAnalysis.hintLive') }}</p>

      <div class="row">
        <span class="k">{{ t('geoAnalysis.center') }}</span>
        <span class="v">{{ centerLabel }}</span>
      </div>
      <button
        type="button"
        class="ghost full"
        :disabled="!canUseSelected"
        @click="useSelected"
      >
        {{ t('geoAnalysis.useSelected') }}
      </button>

      <div class="sec-label">{{ t('geoAnalysis.radius') }}</div>
      <div class="radii">
        <button
          v-for="km in radii"
          :key="km"
          type="button"
          class="radius-btn"
          :class="{ active: geo.radiusKm === km }"
          @click="geo.radiusKm = km"
        >
          {{ km }} km
        </button>
      </div>

      <div class="sec-label">{{ t('geoAnalysis.typeFilter') }}</div>
      <select v-model="geo.typeFilter">
        <option value="">{{ t('geoAnalysis.typeAll') }}</option>
        <option value="vessel">{{ t('objectType.vessel') }}</option>
        <option value="facility">{{ t('objectType.facility') }}</option>
        <option value="event">{{ t('objectType.event') }}</option>
        <option value="area">{{ t('objectType.area') }}</option>
      </select>

      <div class="acts">
        <button type="button" class="primary" :disabled="!geo.center || geo.loading" @click="run">
          {{ geo.loading ? t('geoAnalysis.running') : t('geoAnalysis.run') }}
        </button>
        <button type="button" class="ghost" @click="clear">{{ t('geoAnalysis.clear') }}</button>
      </div>

      <p v-if="errorText" class="err">{{ errorText }}</p>

      <div class="sec-label">
        {{ t('geoAnalysis.results') }} ({{ geo.count }})
      </div>
      <div v-if="!geo.results.length" class="muted">{{ t('geoAnalysis.empty') }}</div>
      <ul v-else class="list">
        <li v-for="row in geo.results" :key="row.id">
          <button type="button" class="row-btn" @click="openOne(row)">
            <span class="rtype gotham-mono">{{ typeLabel(row.type) }}</span>
            <span class="rname">{{ row.name || row.id.slice(0, 8) }}</span>
            <span class="rmeta gotham-mono">
              {{ fmtDist(row.distanceMeters) }}
              <span :class="{ stale: isStale(row.lastSeen) }"> · {{ ageText(row.lastSeen) }}</span>
            </span>
          </button>
        </li>
      </ul>
    </div>

    <footer class="gp-foot">
      <button
        type="button"
        class="ghost"
        :disabled="!geo.results.length"
        @click="toSelection"
      >
        {{ t('geoAnalysis.toSelection') }}
      </button>
      <button
        type="button"
        class="primary-foot"
        :disabled="!geo.results.length || pinBusy"
        @click="pinAllToInvestigation"
      >
        {{ pinBusy ? t('geoAnalysis.pinning') : t('geoAnalysis.pinAll') }}
      </button>
      <p v-if="pinMsg" class="pin-msg" :class="{ err: pinErr }">{{ pinMsg }}</p>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { useGeoAnalysisStore, type GeoRadiusKm } from '@/stores/geoAnalysis';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useSelectionSetStore } from '@/stores/selectionSet';
import { useInvestigationStore } from '@/stores/investigation';
import { getObject, type NearbyObject } from '@/api/objects';

defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t, locale } = useI18n();
const geo = useGeoAnalysisStore();
const selected = useSelectedObjectStore();
const selectionSet = useSelectionSetStore();
const investigation = useInvestigationStore();

const radii: GeoRadiusKm[] = [5, 10, 25, 50];
const pinBusy = ref(false);
const pinMsg = ref('');
const pinErr = ref(false);

const canUseSelected = computed(() => Boolean(selected.open && selected.objectId));

const centerLabel = computed(() => {
  void locale.value;
  if (!geo.center) return t('geoAnalysis.noCenter');
  const name = geo.center.name || geo.center.objectId?.slice(0, 8) || '—';
  return `${name} · ${geo.center.lat.toFixed(3)}, ${geo.center.lng.toFixed(3)}`;
});

const errorText = computed(() => {
  void locale.value;
  if (!geo.error) return '';
  if (geo.error === 'no_center') return t('geoAnalysis.noCenter');
  if (geo.error === 'timeout') return t('geoAnalysis.timeout');
  return geo.error;
});

function typeLabel(type: string) {
  void locale.value;
  return t(`objectType.${type.toLowerCase()}`, type.toUpperCase());
}

function fmtDist(m: number) {
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${m} m`;
}

function isStale(iso: string | undefined) {
  if (!iso) return true;
  const t0 = new Date(iso).getTime();
  if (!Number.isFinite(t0)) return true;
  return Date.now() - t0 > 6 * 3600_000;
}

function ageText(iso: string | undefined) {
  void locale.value;
  if (!iso) return t('geoAnalysis.ageUnknown');
  const t0 = new Date(iso).getTime();
  if (!Number.isFinite(t0)) return t('geoAnalysis.ageUnknown');
  const mins = Math.max(0, Math.round((Date.now() - t0) / 60_000));
  if (mins < 60) return t('geoAnalysis.ageMinutes').replace('{n}', String(mins));
  const hours = Math.round(mins / 60);
  if (hours < 48) return t('geoAnalysis.ageHours').replace('{n}', String(hours));
  const days = Math.round(hours / 24);
  return t('geoAnalysis.ageDays').replace('{n}', String(days));
}

async function useSelected() {
  const id = selected.objectId;
  if (!id) return;
  try {
    const res = await getObject(id);
    const obj = res.data?.data?.object;
    if (!obj || obj.lat == null || obj.lng == null) {
      geo.error = t('geoAnalysis.noGeo');
      return;
    }
    geo.setCenter({
      lat: obj.lat,
      lng: obj.lng,
      objectId: obj.id,
      name: obj.name,
    });
    geo.error = '';
  } catch (e: any) {
    geo.error = e?.response?.data?.message || e?.message || t('geoAnalysis.fail');
  }
}

async function run() {
  if (!geo.center) {
    await useSelected();
  }
  // Show ring without waiting; never flyTo here (camera moveEnd + AIS cull used to freeze).
  geo.ringVisible = true;
  await geo.runProximity();
}

function clear() {
  geo.clearAll();
}

function openOne(row: NearbyObject) {
  selected.openById(row.id, {
    title: row.name,
    lat: row.lat,
    lng: row.lng,
  });
}

function toSelection() {
  if (!geo.results.length) return;
  selectionSet.setFromSearch(
    geo.results.map((r) => ({
      id: r.id,
      type: r.type,
      name: r.name,
      status: r.status,
      props: {
        ...r.props,
        distanceMeters: r.distanceMeters,
        geoCenterName: geo.center?.name || geo.center?.objectId || '',
        geoRadiusKm: geo.radiusKm,
      },
      lat: r.lat,
      lng: r.lng,
      firstSeen: r.firstSeen,
      lastSeen: r.lastSeen,
    }))
  );
}

function evidenceNote(row: NearbyObject) {
  void locale.value;
  const center =
    geo.center?.name ||
    geo.center?.objectId?.slice(0, 8) ||
    t('geoAnalysis.centerFallback');
  return t('geoAnalysis.pinNote')
    .replace('{center}', center)
    .replace('{dist}', fmtDist(row.distanceMeters))
    .replace('{r}', String(geo.radiusKm));
}

async function pinAllToInvestigation() {
  if (!geo.results.length || pinBusy.value) return;
  pinBusy.value = true;
  pinMsg.value = '';
  pinErr.value = false;
  let ok = 0;
  let fail = 0;
  try {
    await investigation.ensureActive();
    for (const row of geo.results) {
      const pinned = await investigation.pin(row.id, evidenceNote(row));
      if (pinned) ok += 1;
      else fail += 1;
    }
    investigation.open = true;
    pinMsg.value = t('geoAnalysis.pinDone')
      .replace('{ok}', String(ok))
      .replace('{fail}', String(fail));
    if (fail > 0) pinErr.value = true;
  } catch (e: any) {
    pinErr.value = true;
    pinMsg.value = e?.message || t('geoAnalysis.pinFail');
  } finally {
    pinBusy.value = false;
  }
}

watch(
  () => selected.objectId,
  () => {
    // Keep center sticky unless user clicks "use selected"
  }
);
</script>

<style scoped>
.geo-panel {
  position: absolute;
  top: 96px;
  right: 16px;
  z-index: 29;
  width: min(300px, calc(100vw - 40px));
  max-height: min(520px, calc(100vh - 120px));
  display: flex;
  flex-direction: column;
  background: #12151a;
  border: 1px solid rgba(0, 255, 157, 0.28);
  border-radius: 8px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

.gp-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.65rem 0.75rem;
  background: #0c0e12;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  cursor: grab;
}

.close {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: #7a8088;
  cursor: pointer;
}

.gp-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overflow-x: hidden;
  padding: 0.55rem 0.7rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  /* Isolate scroll from Cesium canvas compositing cost */
  contain: layout paint style;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  content-visibility: auto;
  contain-intrinsic-size: auto 280px;
}

.hint {
  margin: 0;
  font-size: 11px;
  color: #6a707a;
  line-height: 1.4;
}

.hint.dim {
  color: #5a555e;
  font-size: 10px;
}

.row {
  display: flex;
  gap: 0.5rem;
  font-size: 11px;
}

.k {
  color: #6a707a;
  flex-shrink: 0;
}

.v {
  color: #e8e2d2;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sec-label {
  margin-top: 0.25rem;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #8b8790;
}

.radii {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.radius-btn {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  padding: 0.25rem 0.4rem;
  cursor: pointer;
}

.radius-btn.active,
.radius-btn:hover {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.45);
}

select {
  width: 100%;
  font-size: 11px;
}

.acts {
  display: flex;
  gap: 0.35rem;
}

.ghost,
.primary {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: #8b8790;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.35rem 0.5rem;
  cursor: pointer;
}

.ghost.full {
  width: 100%;
}

.primary {
  flex: 1;
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.45);
  background: rgba(0, 255, 157, 0.08);
}

.ghost:hover:not(:disabled),
.primary:hover:not(:disabled) {
  color: #e8e2d2;
  border-color: rgba(0, 255, 157, 0.55);
}

.ghost:disabled,
.primary:disabled {
  opacity: 0.45;
  cursor: default;
}

.err {
  margin: 0;
  font-size: 11px;
  color: #c45c4a;
}

.muted {
  font-size: 11px;
  color: #6a707a;
}

.row-btn {
  width: 100%;
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 0.4rem;
  align-items: center;
  padding: 0.35rem;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: #e8e2d2;
  text-align: left;
  cursor: pointer;
}

.row-btn:hover {
  border-color: rgba(0, 255, 157, 0.35);
  background: rgba(0, 255, 157, 0.06);
}

.rtype {
  font-size: 9px;
  color: #00ff9d;
  text-transform: uppercase;
}

.rname {
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rmeta {
  font-size: 10px;
  color: #6a707a;
}

.rmeta .stale {
  color: #c4a35a;
}

.gp-foot {
  padding: 0.45rem 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: #0c0e12;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.gp-foot .ghost,
.gp-foot .primary-foot {
  width: 100%;
}

.primary-foot {
  border: 1px solid rgba(0, 255, 157, 0.4);
  border-radius: 2px;
  background: rgba(0, 255, 157, 0.1);
  color: #00ff9d;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.35rem 0.5rem;
  cursor: pointer;
}

.primary-foot:disabled {
  opacity: 0.4;
  cursor: default;
}

.primary-foot:hover:not(:disabled) {
  background: rgba(0, 255, 157, 0.16);
}

.pin-msg {
  margin: 0;
  font-size: 10px;
  color: #6a707a;
  line-height: 1.35;
}

.pin-msg.err {
  color: #c45c4a;
}
</style>
