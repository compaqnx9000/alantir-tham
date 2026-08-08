<template>
  <CelestrakSatellitePopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    :orbit-on="orbitOn"
    @close="closeSelected"
    @toggle-orbit="onToggleOrbit"
    @open-object="openSatelliteObject"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import {
  twoline2satrec,
  propagate,
  gstime,
  eciToGeodetic,
  eciToEcf,
  degreesLong,
  degreesLat,
} from 'satellite.js';
import { useOverlaysStore, satsOrbitKey } from '@/stores/overlays';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { ensureSatelliteObject, ensureSatelliteBatch } from '@/api/objects';
import type { CelestrakSatelliteFeature } from '@/types/celestrakSatellite';
import { isViewerAlive } from '@/utils/cesium';
import { fetchCelestrakActiveTle } from '@/utils/celestrakTle';
import { fetchCelestrakSatcatOwners } from '@/utils/celestrakSatcat';
import CelestrakSatellitePopup from '@/components/CelestrakSatellitePopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();
const selectedObject = useSelectedObjectStore();

const UPDATE_MS = 2000;

const selected = ref<CelestrakSatelliteFeature | null>(null);
const orbitOn = ref(false);

interface SatEntry {
  meta: CelestrakSatelliteFeature;
  satrec: any;
  point: any;
}

let entries: SatEntry[] = [];
let collection: any = null;
let orbitEntity: any = null;
let selectedIndex = -1;
let loadPromise: Promise<void> | null = null;
let handler: any = null;
let timer: number | undefined;
let loaded = false;
let persistBusy = false;
let persistDoneOnce = false;

function toUpsertPayload(m: CelestrakSatelliteFeature) {
  return {
    noradId: m.noradId as number,
    name: m.name,
    objectId: m.objectId,
    owner: m.owner,
    lat: m.lat,
    lng: m.lng,
    altKm: m.altKm,
    inclination: m.inclination,
    meanMotion: m.meanMotion,
    eccentricity: m.eccentricity,
    periodMin: m.periodMin,
    apogeeKm: m.apogeeKm,
    perigeeKm: m.perigeeKm,
    epoch: m.epoch,
  };
}

async function openSatelliteObject(sat?: CelestrakSatelliteFeature | null) {
  const m = sat || selected.value;
  if (!m?.noradId || !Number.isFinite(m.lat) || !Number.isFinite(m.lng)) return;
  const title = m.name || `NORAD ${m.noradId}`;
  try {
    const res = await ensureSatelliteObject(toUpsertPayload(m));
    const obj = res.data?.data;
    if (obj?.id) {
      selectedObject.openById(obj.id, {
        title: obj.name || title,
        lat: obj.lat ?? m.lat,
        lng: obj.lng ?? m.lng,
      });
      return;
    }
  } catch (err) {
    console.warn('[sats] ensure ontology failed', err);
  }
  selectedObject.openByAlias('norad', String(m.noradId), {
    title,
    lat: m.lat,
    lng: m.lng,
  });
}

function sleep(ms: number) {
  return new Promise<void>((r) => window.setTimeout(r, ms));
}

/** Chunked catalog persist (same role as AIS vessel / OpenSky aircraft auto-write). */
async function persistSatellitesToOntology(force = false) {
  if (persistBusy) return;
  if (persistDoneOnce && !force) return;
  const list = entries
    .map((e) => e.meta)
    .filter(
      (m) =>
        m.noradId != null &&
        Number.isFinite(m.lat) &&
        Number.isFinite(m.lng) &&
        !(m.lat === 0 && m.lng === 0)
    );
  if (!list.length) return;
  persistBusy = true;
  let total = 0;
  try {
    const chunkSize = 200;
    for (let i = 0; i < list.length; i += chunkSize) {
      if (!overlays.enabled.sats) break;
      const chunk = list.slice(i, i + chunkSize);
      const res = await ensureSatelliteBatch(chunk.map(toUpsertPayload), chunk.length);
      total += res.data?.count ?? 0;
      console.log(`[sats] persisted ${total}/${list.length} to ontology`);
      await sleep(50);
    }
    persistDoneOnce = true;
  } catch (err) {
    console.warn('[sats] ontology batch persist failed', err);
  } finally {
    persistBusy = false;
  }
}

function clearOrbit() {
  if (!isViewerAlive(props.viewer)) {
    orbitEntity = null;
    return;
  }
  if (orbitEntity) {
    try {
      props.viewer.entities.remove(orbitEntity);
    } catch {
      // ignore
    }
    orbitEntity = null;
  }
}

function closeSelected() {
  selected.value = null;
  selectedIndex = -1;
  orbitOn.value = false;
  clearOrbit();
}

function onToggleOrbit(on: boolean) {
  orbitOn.value = on;
  if (!on) {
    clearOrbit();
    return;
  }
  showOrbitForSelected();
}

function clearLayer() {
  stopTimer();
  closeSelected();
  entries = [];
  if (!isViewerAlive(props.viewer)) {
    collection = null;
    return;
  }
  if (collection) {
    try {
      props.viewer.scene.primitives.remove(collection);
    } catch {
      // ignore
    }
    collection = null;
  }
}

function stopTimer() {
  if (timer != null) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

function startTimer() {
  stopTimer();
  timer = window.setInterval(() => {
    updatePositions();
  }, UPDATE_MS);
}

function numOrNull(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** TLE line-1 epoch → `YYYY-MM-DD HH:mm UTC` (approx from year + day-of-year). */
function formatTleEpoch(l1: string): string {
  const raw = l1.slice(18, 32).trim();
  if (raw.length < 5) return '';
  const yy = Number(raw.slice(0, 2));
  const day = Number(raw.slice(2));
  if (!Number.isFinite(yy) || !Number.isFinite(day)) return '';
  const year = yy < 57 ? 2000 + yy : 1900 + yy;
  const ms = Date.UTC(year, 0, 1) + (day - 1) * 86400000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

function parseTleCatalog(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const next: SatEntry[] = [];

  for (let i = 0; i < lines.length; ) {
    let name = 'Satellite';
    let l1 = '';
    let l2 = '';

    if (lines[i].startsWith('1 ') && lines[i + 1]?.startsWith('2 ')) {
      l1 = lines[i];
      l2 = lines[i + 1];
      i += 2;
    } else if (
      lines[i + 1]?.startsWith('1 ') &&
      lines[i + 2]?.startsWith('2 ')
    ) {
      name = lines[i];
      l1 = lines[i + 1];
      l2 = lines[i + 2];
      i += 3;
    } else {
      i += 1;
      continue;
    }

    try {
      const satrec = twoline2satrec(l1, l2);
      if (!satrec) continue;
      const noradId = numOrNull(l1.slice(2, 7));
      const inclination = numOrNull(l2.slice(8, 16));
      const raan = numOrNull(l2.slice(17, 25));
      const eccentricity = numOrNull(`0.${l2.slice(26, 33)}`);
      const argPerigee = numOrNull(l2.slice(34, 42));
      const meanAnomaly = numOrNull(l2.slice(43, 51));
      const meanMotion = numOrNull(l2.slice(52, 63));
      const periodMin =
        meanMotion && meanMotion > 0 ? 1440 / meanMotion : null;
      // satrec.alta / altp are altitudes in Earth radii above the surface.
      const XKMPER = 6378.135;
      const apogeeKm =
        typeof satrec.alta === 'number' ? satrec.alta * XKMPER : null;
      const perigeeKm =
        typeof satrec.altp === 'number' ? satrec.altp * XKMPER : null;
      next.push({
        satrec,
        point: null,
        meta: {
          id: String(noradId ?? `sat-${next.length}`),
          name,
          noradId,
          objectId: '',
          owner: '',
          inclination,
          meanMotion,
          eccentricity,
          raan,
          argPerigee,
          meanAnomaly,
          periodMin,
          apogeeKm,
          perigeeKm,
          epoch: formatTleEpoch(l1),
          lat: 0,
          lng: 0,
          altKm: 0,
        },
      });
    } catch {
      // skip invalid records
    }
  }
  return next;
}

async function ensureData() {
  if (loaded && entries.length) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const [text, owners] = await Promise.all([
      fetchCelestrakActiveTle(),
      fetchCelestrakSatcatOwners().catch(() => null),
    ]);
    entries = parseTleCatalog(text);
    console.log(`[sats] loaded ${entries.length} TLE records`);
    if (!entries.length) {
      throw new Error('No satellites parsed from TLE catalog');
    }
    if (owners) {
      for (const entry of entries) {
        const id = entry.meta.noradId;
        if (id == null) continue;
        const info = owners.get(id);
        if (!info) continue;
        entry.meta.owner = info.owner;
        if (info.objectId) entry.meta.objectId = info.objectId;
      }
    }
    rebuildFacets();
    loaded = true;
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

function rebuildFacets() {
  const names = new Set<string>();
  const norads = new Set<string>();
  const owners = new Set<string>();
  const objectIds = new Set<string>();
  for (const entry of entries) {
    const m = entry.meta;
    if (m.name) names.add(m.name);
    if (m.noradId != null) norads.add(String(m.noradId));
    if (m.owner) owners.add(m.owner);
    if (m.objectId) objectIds.add(m.objectId);
  }
  overlays.setSatsFacets({
    names: [...names].sort((a, b) => a.localeCompare(b)),
    norads: [...norads].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    owners: [...owners].sort((a, b) => a.localeCompare(b)),
    objectIds: [...objectIds].sort((a, b) => a.localeCompare(b)),
  });
}

function meanAltKm(meta: CelestrakSatelliteFeature) {
  if (
    meta.apogeeKm != null &&
    meta.perigeeKm != null &&
    Number.isFinite(meta.apogeeKm) &&
    Number.isFinite(meta.perigeeKm)
  ) {
    return (meta.apogeeKm + meta.perigeeKm) / 2;
  }
  return meta.altKm;
}

function passesFilter(meta: CelestrakSatelliteFeature) {
  const s = overlays.satsSettings;
  if (s.names.length && !s.names.includes(meta.name)) return false;
  if (s.norads.length) {
    const id = meta.noradId == null ? '' : String(meta.noradId);
    if (!s.norads.includes(id)) return false;
  }
  if (s.owners.length && !s.owners.includes(meta.owner || '')) return false;
  if (s.objectIds.length && !s.objectIds.includes(meta.objectId || '')) return false;
  if (s.orbits.length) {
    const orbit = satsOrbitKey(meanAltKm(meta));
    if (!s.orbits.includes(orbit)) return false;
  }
  return true;
}

function propagateOne(satrec: any, now: Date, gmst: number) {
  const pv = propagate(satrec, now);
  const pos = pv?.position as any;
  if (!pos || typeof pos === 'boolean') return null;
  if (![pos.x, pos.y, pos.z].every((n: number) => Number.isFinite(n))) return null;
  const gd = eciToGeodetic(pos, gmst);
  const lng = degreesLong(gd.longitude);
  const lat = degreesLat(gd.latitude);
  const altKm = gd.height;
  if (![lng, lat, altKm].every(Number.isFinite)) return null;
  return { lng, lat, altKm };
}

function showPrimitives() {
  if (!isViewerAlive(props.viewer) || !entries.length) return;
  if (collection) {
    try {
      props.viewer.scene.primitives.remove(collection);
    } catch {
      // ignore
    }
    collection = null;
  }

  for (const entry of entries) entry.point = null;

  const col = new C.PointPrimitiveCollection();
  const { color: css, pixelSize } = overlays.satsSettings;
  const size = Math.max(3, Math.min(18, Number(pixelSize) || 3));
  const fill = C.Color.fromCssColorString(css || '#67e8f9').withAlpha(0.85);
  const outline = C.Color.fromCssColorString('#e0f7ff');
  const now = new Date();
  const gmst = gstime(now);

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const pos = propagateOne(entry.satrec, now, gmst);
    if (!pos) continue;
    entry.meta.lat = pos.lat;
    entry.meta.lng = pos.lng;
    entry.meta.altKm = pos.altKm;
    if (!passesFilter(entry.meta)) continue;
    entry.point = col.add({
      position: C.Cartesian3.fromDegrees(pos.lng, pos.lat, pos.altKm * 1000),
      pixelSize: size,
      color: fill,
      outlineColor: outline,
      outlineWidth: 0,
      id: { overlayType: 'celestrak-sat', index: i },
    });
  }

  collection = props.viewer.scene.primitives.add(col);

  if (selectedIndex >= 0) {
    const cur = entries[selectedIndex];
    if (!cur?.point) closeSelected();
  }
}

/** One orbital period in ms — prefer satrec.no (rad/min). */
function orbitPeriodMs(satrec: any, meanMotion: number | null) {
  if (satrec?.no > 0) return ((2 * Math.PI) / satrec.no) * 60 * 1000;
  const revPerDay = meanMotion && meanMotion > 0 ? meanMotion : 15;
  return (86400 / revPerDay) * 1000;
}

/**
 * Closed orbital ellipse: propagate over one period in ECI, then convert
 * every sample with the same GMST so the ring stays fixed around Earth.
 * (Time-varying ECEF + PolylineCollection produced broken V-shaped paths.)
 */
function buildOrbitPositions(satrec: any, meanMotion: number | null) {
  const periodMs = orbitPeriodMs(satrec, meanMotion);
  const samples = 180;
  const step = periodMs / samples;
  const start = Date.now();
  const gmst0 = gstime(new Date(start));
  const positions: any[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = new Date(start + i * step);
    const pv = propagate(satrec, t);
    const pos = pv?.position as any;
    if (!pos || typeof pos === 'boolean') continue;
    if (![pos.x, pos.y, pos.z].every((n: number) => Number.isFinite(n))) continue;
    const ecf = eciToEcf(pos, gmst0);
    positions.push(new C.Cartesian3(ecf.x * 1000, ecf.y * 1000, ecf.z * 1000));
  }
  return positions;
}

function showOrbitForSelected() {
  clearOrbit();
  if (!orbitOn.value || selectedIndex < 0 || !isViewerAlive(props.viewer)) return;
  const entry = entries[selectedIndex];
  if (!entry) return;

  const positions = buildOrbitPositions(entry.satrec, entry.meta.meanMotion);
  if (positions.length < 2) return;

  const color = C.Color.fromCssColorString(
    overlays.satsSettings.color || '#67e8f9'
  ).withAlpha(0.9);
  orbitEntity = props.viewer.entities.add({
    id: `celestrak-orbit-${entry.meta.id}`,
    polyline: {
      positions,
      width: 1.5,
      material: color,
      depthFailMaterial: color.withAlpha(0.35),
      arcType: C.ArcType.NONE,
      clampToGround: false,
    },
  });
}

function updatePositions() {
  if (!isViewerAlive(props.viewer) || !entries.length) return;
  const now = new Date();
  const gmst = gstime(now);
  const scratch = new C.Cartesian3();

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry.point) continue;
    const pos = propagateOne(entry.satrec, now, gmst);
    if (!pos) continue;
    entry.meta.lat = pos.lat;
    entry.meta.lng = pos.lng;
    entry.meta.altKm = pos.altKm;
    entry.point.position = C.Cartesian3.fromDegrees(
      pos.lng,
      pos.lat,
      pos.altKm * 1000,
      C.Ellipsoid.WGS84,
      scratch
    );
  }

  if (selected.value && selectedIndex >= 0) {
    const cur = entries[selectedIndex];
    if (cur) selected.value = { ...cur.meta };
  }
}

async function syncLayer(on: boolean) {
  if (!on) {
    clearLayer();
    return;
  }
  try {
    await ensureData();
    showPrimitives();
    startTimer();
    void persistSatellitesToOntology();
  } catch (err) {
    console.warn(err);
  }
}

function onLeftClick(click: any) {
  if (!overlays.enabled.sats || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'celestrak-sat') return;
  const entry = entries[id.index];
  if (!entry) return;
  selectedIndex = id.index;
  selected.value = { ...entry.meta };
  // Keep orbit checkbox state; refresh orbit for newly selected sat if on.
  if (orbitOn.value) showOrbitForSelected();
  else clearOrbit();
  // If object panel already open, switch to this target without requiring「打开对象」.
  if (selectedObject.open) void openSatelliteObject(selected.value);
}

function bindHandler() {
  unbindHandler();
  if (!isViewerAlive(props.viewer)) return;
  handler = new C.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  handler.setInputAction(onLeftClick, C.ScreenSpaceEventType.LEFT_CLICK);
}

function unbindHandler() {
  if (handler && !handler.isDestroyed?.()) handler.destroy();
  handler = null;
}

watch(
  () => overlays.enabled.sats,
  (on) => {
    syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.satsSettingsRevision,
  () => {
    if (!overlays.enabled.sats) return;
    showPrimitives();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.sats) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  unbindHandler();
  clearLayer();
  loaded = false;
});
</script>
