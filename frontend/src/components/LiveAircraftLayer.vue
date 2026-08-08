<template>
  <LiveAircraftPopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    @close="selected = null"
    @open-object="openAircraftObject"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore, aircraftAltitudeKey } from '@/stores/overlays';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useMissionClockStore } from '@/stores/missionClock';
import {
  ensureAircraftObject,
  ensureAircraftBatch,
  getObjectSnapshot,
  searchObjects,
} from '@/api/objects';
import type { OntologyObject } from '@/api/objects';
import type { LiveAircraftFeature } from '@/types/liveAircraft';
import { isViewerAlive } from '@/utils/cesium';
import {
  aircraftOrientationDeg,
  aircraftSymbolKind,
  getAircraftSymbolCanvas,
  type AircraftSymbolKind,
} from '@/utils/adsbAircraftSymbol';
import {
  fetchOpenSkyStates,
  fetchOpenSkyStatesGlobal,
  openskyPollIntervalMs,
  openskyMinPollMs,
  clampOpenSkyBbox,
  type OpenSkyBbox,
} from '@/utils/openskyAircraft';
import { aircraftColorFromAltitudeM } from '@/utils/aircraftAltitudeColor';
import LiveAircraftPopup from '@/components/LiveAircraftPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();
const selectedObject = useSelectedObjectStore();
const mission = useMissionClockStore();

const selected = ref<LiveAircraftFeature | null>(null);

async function openAircraftObject(ac?: LiveAircraftFeature | null) {
  const a = ac || selected.value;
  if (!a?.icao24) return;
  const title = a.callsign?.trim() || a.icao24.toUpperCase();
  try {
    const res = await ensureAircraftObject({
      icao24: a.icao24,
      callsign: a.callsign,
      originCountry: a.originCountry,
      lat: a.lat,
      lng: a.lng,
      baroAltitudeM: a.baroAltitudeM,
      geoAltitudeM: a.geoAltitudeM,
      onGround: a.onGround,
      velocityMs: a.velocityMs,
      trueTrack: a.trueTrack,
      verticalRateMs: a.verticalRateMs,
      squawk: a.squawk,
      updatedAt: a.updatedAt,
    });
    const obj = res.data?.data;
    if (obj?.id) {
      selectedObject.openById(obj.id, {
        title: obj.name || title,
        lat: obj.lat ?? a.lat,
        lng: obj.lng ?? a.lng,
      });
      return;
    }
  } catch (err) {
    console.warn('[aircraft] ensure ontology failed', err);
  }
  selectedObject.openByAlias('icao24', a.icao24, {
    title,
    lat: a.lat,
    lng: a.lng,
  });
}

interface Entry {
  meta: LiveAircraftFeature;
  billboard: any;
  kind: AircraftSymbolKind;
}

const byIcao = new Map<string, Entry>();
/** Last OpenSky batch (unfiltered) — re-applied when settings change. */
let lastBatch: LiveAircraftFeature[] = [];
let collection: any = null;
let handler: any = null;
let pollTimer: number | undefined;
let wantLive = false;
/** Bumps to cancel in-flight *viewport* polls only. */
let fetchGen = 0;
/** Bumps to cancel in-flight *global* pulls only (viewport must not invalidate global). */
let globalGen = 0;
let lastFetchAt = 0;
let backoffMs = 0;
let removeMoveEnd: (() => void) | null = null;
let moveDebounce: number | undefined;
let cullTimer: number | undefined;
let cullCursor = 0;
let cullAllQueued = false;
/** Avoid overlapping ontology batch writes. */
let persistBusy = false;
let scrubTimer: number | undefined;
let scrubGen = 0;
let appliedMode: 'live' | 'scrub' | null = null;

function toUpsertPayload(a: LiveAircraftFeature) {
  return {
    icao24: a.icao24,
    callsign: a.callsign,
    originCountry: a.originCountry,
    lat: a.lat,
    lng: a.lng,
    baroAltitudeM: a.baroAltitudeM,
    geoAltitudeM: a.geoAltitudeM,
    onGround: a.onGround,
    velocityMs: a.velocityMs,
    trueTrack: a.trueTrack,
    verticalRateMs: a.verticalRateMs,
    squawk: a.squawk,
    updatedAt: a.updatedAt,
  };
}

function sleep(ms: number) {
  return new Promise<void>((r) => window.setTimeout(r, ms));
}

/**
 * Persist to ontology.
 * - Normal poll: up to 150 (fire-and-forget).
 * - Global fetch: chunk through the full list and report progress.
 */
async function persistAircraftToOntology(
  list: LiveAircraftFeature[],
  opts?: { full?: boolean }
) {
  const slice = list.filter((a) => a.icao24 && Number.isFinite(a.lat) && Number.isFinite(a.lng));
  if (!slice.length) return 0;

  while (persistBusy) await sleep(250);
  persistBusy = true;
  let total = 0;
  try {
    if (!opts?.full) {
      const res = await ensureAircraftBatch(slice.map(toUpsertPayload), 150, {
        writeObservation: true,
      });
      total = res.data?.count ?? 0;
      if (total > 0) console.log(`[aircraft] persisted ${total} to ontology`);
      return total;
    }

    const chunkSize = 200;
    for (let i = 0; i < slice.length; i += chunkSize) {
      const chunk = slice.slice(i, i + chunkSize);
      const res = await ensureAircraftBatch(chunk.map(toUpsertPayload), chunk.length, {
        writeObservation: true,
      });
      total += res.data?.count ?? 0;
      overlays.setAircraftGlobalStatus(
        tPersistProgress(total, slice.length)
      );
      console.log(`[aircraft] persisted ${total}/${slice.length} to ontology`);
    }
    return total;
  } catch (err) {
    console.warn('[aircraft] ontology batch persist failed', err);
    throw err;
  } finally {
    persistBusy = false;
  }
}

function tPersistProgress(done: number, all: number) {
  return `入库 ${done}/${all}`;
}

function ensureCollection() {
  if (!isViewerAlive(props.viewer)) return null;
  if (collection) return collection;
  collection = props.viewer.scene.primitives.add(new C.BillboardCollection());
  return collection;
}

function clearGraphics() {
  selected.value = null;
  byIcao.clear();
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

function altitudeMeters(meta: LiveAircraftFeature) {
  const m = meta.geoAltitudeM ?? meta.baroAltitudeM;
  if (m != null && Number.isFinite(m) && m > 0) return m;
  return meta.onGround ? 80 : 8000;
}

function phaseOf(meta: LiveAircraftFeature): 'airborne' | 'ground' {
  return aircraftSymbolKind({
    onGround: meta.onGround,
    velocityMs: meta.velocityMs,
  });
}

function passesFilter(meta: LiveAircraftFeature) {
  const s = overlays.aircraftSettings;
  if (s.countries.length && !s.countries.includes(meta.originCountry || '')) {
    return false;
  }
  if (s.phases.length && !s.phases.includes(phaseOf(meta))) return false;
  if (s.altitudes.length) {
    const alt = aircraftAltitudeKey(
      meta.geoAltitudeM ?? meta.baroAltitudeM,
      meta.onGround
    );
    if (!s.altitudes.includes(alt)) return false;
  }
  if (s.callsigns.length) {
    const cs = (meta.callsign || '').trim();
    if (!cs || !s.callsigns.includes(cs)) return false;
  }
  return true;
}

function symbolDims(kind: AircraftSymbolKind) {
  const base = Math.max(12, Math.min(40, Number(overlays.aircraftSettings.symbolSize) || 26));
  const s = kind === 'ground' ? Math.max(10, Math.round(base * 0.72)) : base;
  return { w: s, h: s };
}

function billboardTint(meta: LiveAircraftFeature, kind: AircraftSymbolKind) {
  const s = overlays.aircraftSettings;
  let css = s.color || '#e879f9';
  if (s.colorByAltitude) {
    const altM =
      meta.onGround && (meta.geoAltitudeM == null || meta.geoAltitudeM <= 0)
        ? 0
        : meta.geoAltitudeM ?? meta.baroAltitudeM ?? 0;
    css = aircraftColorFromAltitudeM(altM);
  }
  const c = C.Color.fromCssColorString(css);
  return kind === 'ground' ? c.withAlpha(0.75) : c.withAlpha(1);
}

function applyStyle(entry: Entry) {
  const dims = symbolDims(entry.kind);
  entry.billboard.image = getAircraftSymbolCanvas(entry.kind);
  entry.billboard.width = dims.w;
  entry.billboard.height = dims.h;
  entry.billboard.color = billboardTint(entry.meta, entry.kind);
}

function rebuildFacets(list: LiveAircraftFeature[]) {
  const countries = new Set<string>();
  const callsigns = new Set<string>();
  for (const a of list) {
    if (a.originCountry) countries.add(a.originCountry);
    const cs = (a.callsign || '').trim();
    if (cs) callsigns.add(cs);
  }
  overlays.setAircraftFacets({
    countries: [...countries].sort((a, b) => a.localeCompare(b)),
    callsigns: [...callsigns].sort((a, b) => a.localeCompare(b)),
  });
}

function billboardRotation(meta: LiveAircraftFeature) {
  const deg = aircraftOrientationDeg(meta.trueTrack);
  return C.Math.toRadians(-deg);
}

function normalizeLon(lon: number) {
  return ((lon + 540) % 360) - 180;
}

/**
 * Viewport bbox for OpenSky. Prefer camera view rectangle; in 3D that often
 * returns null — fall back to a box around the camera aim point.
 * Always clamp so we never request the whole planet (burns credits → 429).
 */
function viewBbox(): OpenSkyBbox | null {
  if (!isViewerAlive(props.viewer)) return null;
  try {
    const cam = props.viewer.camera;
    let focusCart = cam.pickEllipsoid?.(
      new C.Cartesian2(
        props.viewer.canvas.clientWidth / 2,
        props.viewer.canvas.clientHeight / 2
      ),
      C.Ellipsoid.WGS84
    );
    if (!focusCart) focusCart = cam.positionWC;
    const focusC = C.Cartographic.fromCartesian(focusCart, C.Ellipsoid.WGS84);
    const focusLat = focusC ? C.Math.toDegrees(focusC.latitude) : 0;
    const focusLon = focusC ? C.Math.toDegrees(focusC.longitude) : 0;

    const rect = cam.computeViewRectangle(C.Ellipsoid.WGS84);
    if (rect) {
      let lamin = C.Math.toDegrees(rect.south);
      let lamax = C.Math.toDegrees(rect.north);
      let lomin = C.Math.toDegrees(rect.west);
      let lomax = C.Math.toDegrees(rect.east);
      if ([lamin, lamax, lomin, lomax].every(Number.isFinite) && lamax > lamin) {
        if (lomax <= lomin) {
          return clampOpenSkyBbox(
            {
              lamin: focusLat - 5,
              lamax: focusLat + 5,
              lomin: focusLon - 5,
              lomax: focusLon + 5,
            },
            focusLat,
            focusLon
          );
        }
        const padLat = Math.max(0.3, (lamax - lamin) * 0.05);
        const padLon = Math.max(0.3, (lomax - lomin) * 0.05);
        const raw: OpenSkyBbox = {
          lamin: Math.max(-85, lamin - padLat),
          lamax: Math.min(85, lamax + padLat),
          lomin: normalizeLon(lomin - padLon),
          lomax: normalizeLon(lomax + padLon),
        };
        if (raw.lomax > raw.lomin) {
          return clampOpenSkyBbox(raw, focusLat, focusLon);
        }
      }
    }

    const height = Math.max(cam.positionCartographic?.height ?? 2e6, 5e4);
    const half = Math.min(5, Math.max(1.5, (height / 111_000) * 0.35));
    const raw: OpenSkyBbox = {
      lamin: Math.max(-85, focusLat - half),
      lamax: Math.min(85, focusLat + half),
      lomin: normalizeLon(focusLon - half),
      lomax: normalizeLon(focusLon + half),
    };
    if (raw.lomax <= raw.lomin) {
      raw.lomin = Math.max(-180, focusLon - half);
      raw.lomax = Math.min(180, focusLon + half);
    }
    if (raw.lomax <= raw.lomin) return null;
    return clampOpenSkyBbox(raw, focusLat, focusLon);
  } catch (err) {
    console.warn('[aircraft] viewBbox failed', err);
    return null;
  }
}

function upsertAircraft(raw: LiveAircraftFeature, opts?: { skipCull?: boolean }) {
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return;

  const meta: LiveAircraftFeature = {
    ...raw,
    icao24: String(raw.icao24).toLowerCase(),
    callsign: String(raw.callsign || ''),
    originCountry: String(raw.originCountry || ''),
    lat,
    lng,
    squawk: String(raw.squawk || ''),
  };

  if (!passesFilter(meta)) return;

  const col = ensureCollection();
  if (!col) return;

  const alt = altitudeMeters(meta);
  const pos = C.Cartesian3.fromDegrees(lng, lat, alt);
  const kind = phaseOf(meta);
  const rotation = billboardRotation(meta);
  const dims = symbolDims(kind);
  let entry = byIcao.get(meta.icao24);

  if (!entry) {
    entry = {
      meta,
      kind,
      billboard: col.add({
        position: pos,
        image: getAircraftSymbolCanvas(kind),
        width: dims.w,
        height: dims.h,
        color: billboardTint(meta, kind),
        rotation,
        verticalOrigin: C.VerticalOrigin.CENTER,
        horizontalOrigin: C.HorizontalOrigin.CENTER,
        alignedAxis: C.Cartesian3.ZERO,
        disableDepthTestDistance: 2.5e6,
        scaleByDistance: new C.NearFarScalar(5.0e5, 1.1, 2.5e7, 0.4),
        // Show immediately; occluder cull refines later. (show:false + per-add
        // cull reset made global pulls look nearly empty on slower links.)
        show: true,
        id: { overlayType: 'live-aircraft', icao24: meta.icao24 },
      }),
    };
    byIcao.set(meta.icao24, entry);
    if (!opts?.skipCull) queueCullAll();
  } else {
    entry.meta = {
      ...entry.meta,
      ...meta,
      callsign: meta.callsign || entry.meta.callsign,
      originCountry: meta.originCountry || entry.meta.originCountry,
      squawk: meta.squawk || entry.meta.squawk,
    };
    entry.billboard.position = pos;
    entry.billboard.rotation = rotation;
    if (entry.kind !== kind) entry.kind = kind;
    applyStyle(entry);
  }

  if (selected.value?.icao24 === meta.icao24) {
    selected.value = { ...entry.meta };
  }
}

function mergeAircraft(prev: LiveAircraftFeature, raw: LiveAircraftFeature): LiveAircraftFeature {
  return {
    ...prev,
    ...raw,
    icao24: String(raw.icao24).toLowerCase(),
    callsign: raw.callsign || prev.callsign,
    originCountry: raw.originCountry || prev.originCountry,
    squawk: raw.squawk || prev.squawk,
  };
}

function removeAircraft(icao24: string) {
  const icao = icao24.toLowerCase();
  const entry = byIcao.get(icao);
  if (!entry) return;
  try {
    collection?.remove(entry.billboard);
  } catch {
    // ignore
  }
  byIcao.delete(icao);
  if (selected.value?.icao24 === icao) selected.value = null;
}

function applyBatch(list: LiveAircraftFeature[], opts?: { replace?: boolean; merge?: boolean }) {
  if (!Array.isArray(list)) return;

  const replace = Boolean(opts?.replace);
  const merge = Boolean(opts?.merge);

  // OpenSky can return [] (bbox/auth/rate-limit edge) — never wipe seeded aircraft.
  if (!list.length && !replace) return;

  if (replace) {
    lastBatch = list;
  } else if (merge) {
    const catalog = new Map(lastBatch.map((a) => [a.icao24, a]));
    for (const raw of list) {
      const icao24 = String(raw.icao24).toLowerCase();
      const prev = catalog.get(icao24);
      catalog.set(
        icao24,
        prev ? mergeAircraft(prev, { ...raw, icao24 }) : { ...raw, icao24 }
      );
    }
    lastBatch = [...catalog.values()];
  } else {
    lastBatch = list;
  }

  rebuildFacets(lastBatch);

  if (replace || !merge) {
    const seen = new Set<string>();
    const CHUNK = 800;
    const filtered = lastBatch.filter((a) => passesFilter(a));
    // Sync path for small sets; chunked for global pulls so UI can paint.
    if (filtered.length <= CHUNK) {
      for (const a of filtered) {
        upsertAircraft(a, { skipCull: true });
        seen.add(a.icao24.toLowerCase());
      }
      for (const [icao] of [...byIcao.entries()]) {
        if (seen.has(icao)) continue;
        removeAircraft(icao);
      }
      queueCullAll();
      return;
    }

    for (const a of filtered) seen.add(a.icao24.toLowerCase());
    for (const [icao] of [...byIcao.entries()]) {
      if (seen.has(icao)) continue;
      removeAircraft(icao);
    }
    let i = 0;
    const pump = () => {
      const end = Math.min(i + CHUNK, filtered.length);
      for (; i < end; i++) {
        upsertAircraft(filtered[i], { skipCull: true });
      }
      overlays.setAircraftGlobalStatus(
        `${Math.min(i, filtered.length)}/${filtered.length}`
      );
      if (i < filtered.length) {
        window.setTimeout(pump, 0);
        return;
      }
      queueCullAll();
    };
    pump();
    return;
  }

  const catalog = new Map(lastBatch.map((a) => [a.icao24, a]));
  for (const raw of list) {
    const icao24 = String(raw.icao24).toLowerCase();
    const meta = catalog.get(icao24);
    if (!meta || !passesFilter(meta)) {
      removeAircraft(icao24);
      continue;
    }
    upsertAircraft(meta, { skipCull: true });
  }
  queueCullAll();
}

function reapplySettings() {
  if (!overlays.enabled.aircraft) return;
  // Full rebuild from last batch so filters + styles stay in sync.
  const kept = lastBatch;
  clearGraphics();
  if (kept.length) applyBatch(kept, { replace: true });
}

/** Map ontology row → live aircraft feature for instant globe seed. */
function ontologyToAircraft(o: OntologyObject): LiveAircraftFeature | null {
  if (o.lat == null || o.lng == null) return null;
  const p = o.props || {};
  const icao24 = String(
    p.icao24 || o.aliases?.find((a) => a.scheme === 'icao24')?.value || ''
  )
    .trim()
    .toLowerCase();
  if (!icao24) return null;
  return {
    icao24,
    callsign: String(p.callsign || ''),
    originCountry: String(p.originCountry || ''),
    lat: o.lat,
    lng: o.lng,
    baroAltitudeM: p.baroAltitudeM ?? null,
    geoAltitudeM: p.geoAltitudeM ?? null,
    onGround: Boolean(p.onGround),
    velocityMs: p.velocityMs ?? null,
    trueTrack: p.trueTrack ?? null,
    verticalRateMs: p.verticalRateMs ?? null,
    squawk: String(p.squawk || ''),
    lastContact: null,
    updatedAt: o.lastSeen || new Date().toISOString(),
  };
}

/** Seed from ontology DB so the globe is not empty while waiting for OpenSky. */
async function seedFromOntology() {
  try {
    const res = await searchObjects({ type: 'aircraft', limit: 500 });
    const rows = res.data?.data || [];
    const list: LiveAircraftFeature[] = [];
    for (const o of rows) {
      const a = ontologyToAircraft(o);
      if (a) list.push(a);
    }
    if (!list.length || !overlays.enabled.aircraft) return;
    applyBatch(list, { merge: true });
  } catch (err) {
    console.warn('[aircraft] ontology seed failed', err);
  }
}

function stopCull() {
  if (cullTimer != null) {
    window.clearTimeout(cullTimer);
    cullTimer = undefined;
  }
  cullAllQueued = false;
  cullCursor = 0;
}

function queueCullAll() {
  cullAllQueued = true;
  cullCursor = 0;
  scheduleCullSlice();
}

function scheduleCullSlice() {
  if (cullTimer != null) return;
  cullTimer = window.setTimeout(() => {
    cullTimer = undefined;
    runCullSlice();
  }, 0);
}

function runCullSlice() {
  if (!overlays.enabled.aircraft || !isViewerAlive(props.viewer) || !byIcao.size) {
    cullAllQueued = false;
    return;
  }
  const scene = props.viewer.scene;
  const cam = scene.camera.positionWC;
  const occluder =
    scene.mode === C.SceneMode.SCENE3D
      ? new C.EllipsoidalOccluder(C.Ellipsoid.WGS84, cam)
      : null;

  const entries = [...byIcao.values()];
  const slice = 400;
  const end = Math.min(cullCursor + slice, entries.length);
  for (let i = cullCursor; i < end; i++) {
    const entry = entries[i];
    if (!entry?.billboard) continue;
    if (!occluder) {
      entry.billboard.show = true;
      continue;
    }
    entry.billboard.show = occluder.isPointVisible(entry.billboard.position);
  }
  cullCursor = end;
  if (cullCursor < entries.length) {
    scheduleCullSlice();
    return;
  }
  cullAllQueued = false;
  cullCursor = 0;
}

function stopPoll() {
  if (pollTimer != null) {
    window.clearTimeout(pollTimer);
    pollTimer = undefined;
  }
}

function scheduleNextPoll(delayMs: number) {
  stopPoll();
  if (!wantLive) return;
  // During global pull / hold, do not schedule viewport bbox polls.
  if (overlays.aircraftGlobalBusy) return;
  if (Date.now() < overlays.aircraftGlobalHoldUntil) {
    const wait = overlays.aircraftGlobalHoldUntil - Date.now();
    pollTimer = window.setTimeout(() => {
      void tickFetch();
    }, Math.max(1000, wait));
    return;
  }
  const ms = Math.max(openskyMinPollMs(), delayMs);
  pollTimer = window.setTimeout(() => {
    void tickFetch();
  }, ms);
}

async function tickFetch() {
  if (!wantLive || !overlays.enabled.aircraft) return;
  if (overlays.aircraftGlobalBusy) return;
  if (Date.now() < overlays.aircraftGlobalHoldUntil) {
    scheduleNextPoll(overlays.aircraftGlobalHoldUntil - Date.now());
    return;
  }
  const gen = ++fetchGen;
  const bbox = viewBbox();
  if (!bbox) {
    console.warn('[aircraft] no viewport bbox yet — retry shortly');
    scheduleNextPoll(5000);
    return;
  }
  const minPoll = openskyMinPollMs();
  const since = Date.now() - lastFetchAt;
  if (lastFetchAt > 0 && since < minPoll) {
    scheduleNextPoll(minPoll - since);
    return;
  }

  try {
    const result = await fetchOpenSkyStates(bbox);
    if (gen !== fetchGen || !wantLive) return;
    if (overlays.aircraftGlobalBusy || Date.now() < overlays.aircraftGlobalHoldUntil) return;
    lastFetchAt = Date.now();
    if (result.rateLimited) {
      backoffMs = Math.min(300_000, Math.max(result.retryAfterMs, backoffMs || 120_000));
      console.warn(`[aircraft] OpenSky 429 — retry in ${Math.round(backoffMs / 1000)}s`);
      scheduleNextPoll(backoffMs);
      return;
    }
    backoffMs = 0;
    if (result.aircraft.length) {
      applyBatch(result.aircraft, { merge: true });
      persistAircraftToOntology(result.aircraft);
    }
    scheduleNextPoll(result.retryAfterMs || openskyPollIntervalMs(bbox));
  } catch (err) {
    console.warn('[aircraft] OpenSky fetch failed', err);
    if (gen !== fetchGen || !wantLive) return;
    scheduleNextPoll(openskyPollIntervalMs(bbox));
  }
}

async function runGlobalFetch() {
  if (mission.isScrubbing) return;
  if (!overlays.enabled.aircraft) {
    overlays.setEnabled('aircraft', true);
  }
  wantLive = true;
  // Cancel scheduled + in-flight viewport polls so they cannot steal fetchGen
  // or race-apply while the multi-minute global /states/all is in flight.
  stopPoll();
  if (moveDebounce != null) {
    window.clearTimeout(moveDebounce);
    moveDebounce = undefined;
  }
  fetchGen += 1;
  overlays.setAircraftGlobalBusy(true);
  overlays.setAircraftGlobalStatus('');
  const g = ++globalGen;
  try {
    const result = await fetchOpenSkyStatesGlobal();
    if (g !== globalGen) return;
    lastFetchAt = Date.now();
    if (result.rateLimited) {
      backoffMs = Math.min(300_000, Math.max(result.retryAfterMs, backoffMs || 120_000));
      overlays.setAircraftGlobalStatus(
        `429 — wait ~${Math.round(backoffMs / 1000)}s`
      );
      overlays.holdAircraftGlobal(backoffMs);
      scheduleNextPoll(backoffMs);
      return;
    }
    backoffMs = 0;
    if (result.aircraft.length) {
      applyBatch(result.aircraft, { replace: true });
    }
    // Hold viewport polling for 5 minutes after a successful global pull.
    overlays.holdAircraftGlobal(300_000);
    overlays.setAircraftGlobalStatus(`地图 ${result.aircraft.length} · 入库中…`);
    console.log(`[aircraft] global fetch: ${result.aircraft.length} states`);
    const saved = await persistAircraftToOntology(result.aircraft, { full: true });
    if (g !== globalGen) return;
    overlays.setAircraftGlobalStatus(
      `${result.aircraft.length}|${saved}`
    );
    scheduleNextPoll(300_000);
  } catch (err: any) {
    console.warn('[aircraft] global OpenSky fetch failed', err);
    overlays.setAircraftGlobalStatus(err?.message || 'failed');
    scheduleNextPoll(openskyMinPollMs());
  } finally {
    if (g === globalGen) overlays.setAircraftGlobalBusy(false);
  }
}

function onCameraMoveEnd() {
  if (!wantLive || !overlays.enabled.aircraft) return;
  if (overlays.aircraftGlobalBusy) return;
  if (Date.now() < overlays.aircraftGlobalHoldUntil) return;
  if (moveDebounce != null) window.clearTimeout(moveDebounce);
  moveDebounce = window.setTimeout(() => {
    moveDebounce = undefined;
    if (overlays.aircraftGlobalBusy) return;
    if (Date.now() < overlays.aircraftGlobalHoldUntil) return;
    const minPoll = openskyMinPollMs();
    const since = Date.now() - lastFetchAt;
    if (lastFetchAt > 0 && since < minPoll) {
      scheduleNextPoll(minPoll - since);
      return;
    }
    stopPoll();
    void tickFetch();
  }, 1200);
}

function bindCamera() {
  unbindCamera();
  if (!isViewerAlive(props.viewer)) return;
  const cb = () => onCameraMoveEnd();
  props.viewer.camera.moveEnd.addEventListener(cb);
  removeMoveEnd = () => {
    try {
      props.viewer.camera.moveEnd.removeEventListener(cb);
    } catch {
      // ignore
    }
  };
}

function unbindCamera() {
  removeMoveEnd?.();
  removeMoveEnd = null;
  if (moveDebounce != null) {
    window.clearTimeout(moveDebounce);
    moveDebounce = undefined;
  }
}

function onLeftClick(click: any) {
  if (!overlays.enabled.aircraft || !isViewerAlive(props.viewer)) return;
  const picked = props.viewer.scene.pick(click.position);
  const id = picked?.id;
  if (!id || id.overlayType !== 'live-aircraft') return;
  const entry = byIcao.get(String(id.icao24 || '').toLowerCase());
  if (!entry) return;
  selected.value = { ...entry.meta };
  // If object panel already open, switch to this target without requiring「打开对象」.
  if (selectedObject.open) void openAircraftObject(selected.value);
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

async function loadSnapshot(asOf: string) {
  const myGen = ++scrubGen;
  try {
    const res = await getObjectSnapshot({ asOf, type: 'aircraft', limit: 800 });
    if (myGen !== scrubGen) return;
    if (!overlays.enabled.aircraft || mission.isLive) return;
    clearGraphics();
    ensureCollection();
    const positions = res.data?.data?.positions || [];
    const list: LiveAircraftFeature[] = [];
    for (const p of positions) {
      const icao24 = String(p.icao24 || p.props?.icao24 || '')
        .trim()
        .toLowerCase();
      if (!icao24) continue;
      const callsign = String(p.callSign || p.props?.callsign || p.name || '').trim();
      list.push({
        icao24,
        callsign,
        originCountry: String(p.originCountry || p.props?.originCountry || ''),
        lat: p.lat,
        lng: p.lng,
        baroAltitudeM: p.baroAltitudeM ?? p.props?.baroAltitudeM ?? null,
        geoAltitudeM: p.geoAltitudeM ?? p.props?.geoAltitudeM ?? null,
        onGround: Boolean(p.onGround ?? p.props?.onGround),
        velocityMs: p.velocityMs ?? p.props?.velocityMs ?? null,
        trueTrack: p.trueTrack ?? p.heading ?? p.props?.trueTrack ?? null,
        verticalRateMs: p.verticalRateMs ?? p.props?.verticalRateMs ?? null,
        squawk: String(p.squawk || p.props?.squawk || ''),
        lastContact: null,
        updatedAt: p.observedAt,
      });
    }
    applyBatch(list, { replace: true });
  } catch (err) {
    console.warn('[aircraft] snapshot failed', err);
  }
}

function scheduleSnapshot() {
  if (scrubTimer != null) window.clearTimeout(scrubTimer);
  scrubTimer = window.setTimeout(() => {
    scrubTimer = undefined;
    if (!overlays.enabled.aircraft || mission.isLive) return;
    void loadSnapshot(mission.asOfIso);
  }, 280);
}

async function syncLayer(on: boolean) {
  if (!on) {
    wantLive = false;
    appliedMode = null;
    stopPoll();
    stopCull();
    fetchGen += 1;
    globalGen += 1;
    lastBatch = [];
    lastFetchAt = 0;
    backoffMs = 0;
    clearGraphics();
    return;
  }

  ensureCollection();
  bindCamera();

  const nextMode = mission.isLive ? 'live' : 'scrub';
  const modeChanged = appliedMode !== nextMode;

  if (nextMode === 'live') {
    wantLive = true;
    if (modeChanged) {
      stopPoll();
      fetchGen += 1;
      clearGraphics();
      ensureCollection();
      void seedFromOntology();
      await tickFetch();
    } else if (!pollTimer) {
      await tickFetch();
    }
    appliedMode = 'live';
    return;
  }

  // Scrub: freeze OpenSky, show ontology observations ≤ asOf.
  wantLive = false;
  stopPoll();
  fetchGen += 1;
  globalGen += 1;
  if (modeChanged) clearGraphics();
  appliedMode = 'scrub';
  scheduleSnapshot();
}

watch(
  () => overlays.enabled.aircraft,
  (on) => {
    void syncLayer(Boolean(on));
  },
  { immediate: true }
);

watch(
  () => overlays.aircraftSettingsRevision,
  () => {
    reapplySettings();
  }
);

watch(
  () => overlays.aircraftGlobalFetchSeq,
  (seq, prev) => {
    if (!seq || seq === prev) return;
    if (mission.isScrubbing) return;
    void runGlobalFetch();
  }
);

watch(
  () => mission.mode,
  () => {
    if (!overlays.enabled.aircraft) return;
    void syncLayer(true);
  }
);

watch(
  () => mission.missionTimeMs,
  () => {
    if (!overlays.enabled.aircraft || mission.isLive) return;
    scheduleSnapshot();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    bindCamera();
    if (overlays.enabled.aircraft) void syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
  bindCamera();
});

onUnmounted(() => {
  wantLive = false;
  if (scrubTimer != null) window.clearTimeout(scrubTimer);
  stopPoll();
  stopCull();
  unbindCamera();
  unbindHandler();
  clearGraphics();
});
</script>
