<template>
  <LiveVesselPopup
    v-if="viewer"
    :viewer="viewer"
    :selected="selected"
    @close="selected = null"
    @open-object="openObjectFromPopup"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as Cesium from 'cesium';
import { useOverlaysStore, vesselPhaseKey, vesselSpeedKey, vesselTypeKey, VESSEL_SPEED_COLORS } from '@/stores/overlays';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useMissionClockStore } from '@/stores/missionClock';
import type { LiveVesselFeature } from '@/types/liveVessel';
import { isViewerAlive } from '@/utils/cesium';
import {
  getAisSymbolCanvas,
  isSleepingTarget,
  orientationDeg,
  type AisSymbolKind,
} from '@/utils/aisVesselSymbol';
import { getObjectSnapshot, searchObjects } from '@/api/objects';
import LiveVesselPopup from '@/components/LiveVesselPopup.vue';

const props = defineProps<{ viewer: any }>();

const C = Cesium as any;
const overlays = useOverlaysStore();
const selectedObject = useSelectedObjectStore();
const mission = useMissionClockStore();

const selected = ref<LiveVesselFeature | null>(null);

function openObjectFromPopup() {
  const v = selected.value;
  if (!v?.mmsi) return;
  selectedObject.openByAlias('mmsi', v.mmsi, {
    title: v.name || v.mmsi,
    lat: v.lat,
    lng: v.lng,
  });
}

interface Entry {
  meta: LiveVesselFeature;
  billboard: any;
  kind: AisSymbolKind;
}

const byMmsi = new Map<string, Entry>();
/** Merged AIS catalog for filter/settings re-sync (not redrawn every batch). */
const lastBatchByMmsi = new Map<string, LiveVesselFeature>();
let collection: any = null;
let handler: any = null;
let socket: WebSocket | null = null;
let reconnectTimer: number | undefined;
let wantLive = false;
let cullTimer: number | undefined;
let cullCursor = 0;
let removeMoveEnd: (() => void) | null = null;
let cullAllQueued = false;
let scrubTimer: number | undefined;
let scrubGen = 0;
/** Last applied mission mode — avoid clear/reseed on unrelated ticks. */
let appliedMode: 'live' | 'scrub' | null = null;
let facetTimer: number | undefined;
let settingsTimer: number | undefined;
let lastFilterSig = '';

function ensureCollection() {
  if (!isViewerAlive(props.viewer)) return null;
  if (collection) return collection;
  collection = props.viewer.scene.primitives.add(new C.BillboardCollection());
  return collection;
}

function clearGraphics() {
  selected.value = null;
  byMmsi.clear();
  lastBatchByMmsi.clear();
  if (facetTimer != null) {
    window.clearTimeout(facetTimer);
    facetTimer = undefined;
  }
  if (settingsTimer != null) {
    window.clearTimeout(settingsTimer);
    settingsTimer = undefined;
  }
  lastFilterSig = '';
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

function symbolKind(meta: LiveVesselFeature): AisSymbolKind {
  return isSleepingTarget({
    sog: meta.sog,
    navStatus: meta.navStatus,
    heading: meta.heading,
    cog: meta.cog,
  })
    ? 'sleeping'
    : 'activated';
}

function passesFilter(meta: LiveVesselFeature) {
  const s = overlays.vesselSettings;
  const phase = vesselPhaseKey(meta);
  if (s.phases.length && !s.phases.includes(phase)) return false;
  if (s.speeds.length && !s.speeds.includes(vesselSpeedKey(meta.sog))) return false;
  if (s.types.length && !s.types.includes(vesselTypeKey(meta.shipType))) return false;
  if (s.destinations.length) {
    const dest = (meta.destination || '').trim();
    if (!dest || !s.destinations.includes(dest)) return false;
  }
  return true;
}

function symbolDims(kind: AisSymbolKind) {
  const base = Math.max(12, Math.min(40, Number(overlays.vesselSettings.symbolSize) || 22));
  const s = kind === 'sleeping' ? Math.max(10, Math.round(base * 0.72)) : base;
  return { w: s, h: s };
}

function billboardTint(meta: LiveVesselFeature, kind: AisSymbolKind) {
  const s = overlays.vesselSettings;
  let css = s.color || '#00e68a';
  if (s.colorBySpeed) {
    css = VESSEL_SPEED_COLORS[vesselSpeedKey(meta.sog)];
  }
  const c = C.Color.fromCssColorString(css);
  return kind === 'sleeping' ? c.withAlpha(0.75) : c.withAlpha(1);
}

function applyStyle(entry: Entry) {
  const dims = symbolDims(entry.kind);
  entry.billboard.image = getAisSymbolCanvas(entry.kind);
  entry.billboard.width = dims.w;
  entry.billboard.height = dims.h;
  entry.billboard.color = billboardTint(entry.meta, entry.kind);
}

function rebuildFacets() {
  const destinations = new Set<string>();
  for (const v of lastBatchByMmsi.values()) {
    const d = (v.destination || '').trim();
    if (d) destinations.add(d);
  }
  overlays.setVesselFacets({
    destinations: [...destinations].sort((a, b) => a.localeCompare(b)),
  });
}

function scheduleFacetRebuild() {
  if (facetTimer != null) return;
  facetTimer = window.setTimeout(() => {
    facetTimer = undefined;
    rebuildFacets();
  }, 5000);
}

function mergeVessel(prev: LiveVesselFeature, raw: LiveVesselFeature): LiveVesselFeature {
  return {
    ...prev,
    ...raw,
    name: raw.name || prev.name,
    callSign: raw.callSign || prev.callSign,
    imo: raw.imo || prev.imo,
    destination: raw.destination || prev.destination,
    shipType: raw.shipType ?? prev.shipType,
  };
}

function removeVessel(mmsi: string) {
  const entry = byMmsi.get(mmsi);
  if (!entry) return;
  try {
    collection?.remove(entry.billboard);
  } catch {
    // ignore
  }
  byMmsi.delete(mmsi);
  if (selected.value?.mmsi === mmsi) selected.value = null;
}

/** Cesium billboard rotation is CCW; maritime heading is CW from north. */
function billboardRotation(meta: LiveVesselFeature) {
  const deg = orientationDeg(meta.heading, meta.cog);
  return C.Math.toRadians(-deg);
}

function upsertVessel(raw: LiveVesselFeature) {
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return;

  const meta: LiveVesselFeature = {
    mmsi: String(raw.mmsi),
    name: String(raw.name || ''),
    lat,
    lng,
    sog: raw.sog ?? null,
    cog: raw.cog ?? null,
    heading: raw.heading ?? null,
    navStatus: raw.navStatus ?? null,
    shipType: raw.shipType ?? null,
    callSign: String(raw.callSign || ''),
    imo: String(raw.imo || ''),
    destination: String(raw.destination || ''),
    draught: raw.draught ?? null,
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
  };

  if (!passesFilter(meta)) return;

  const col = ensureCollection();
  if (!col) return;

  const pos = C.Cartesian3.fromDegrees(lng, lat, 40);
  const kind = symbolKind(meta);
  const rotation = billboardRotation(meta);
  const dims = symbolDims(kind);
  let entry = byMmsi.get(meta.mmsi);

  if (!entry) {
    entry = {
      meta,
      kind,
      billboard: col.add({
        position: pos,
        image: getAisSymbolCanvas(kind),
        width: dims.w,
        height: dims.h,
        rotation,
        color: billboardTint(meta, kind),
        verticalOrigin: C.VerticalOrigin.CENTER,
        horizontalOrigin: C.HorizontalOrigin.CENTER,
        alignedAxis: C.Cartesian3.ZERO,
        disableDepthTestDistance: 2.5e6,
        scaleByDistance: new C.NearFarScalar(5.0e5, 1.15, 2.5e7, 0.45),
        show: false,
        id: { overlayType: 'live-vessel', mmsi: meta.mmsi },
      }),
    };
    byMmsi.set(meta.mmsi, entry);
    queueCullAll();
  } else {
    entry.meta = {
      ...entry.meta,
      ...meta,
      name: meta.name || entry.meta.name,
      callSign: meta.callSign || entry.meta.callSign,
      imo: meta.imo || entry.meta.imo,
      destination: meta.destination || entry.meta.destination,
      shipType: meta.shipType ?? entry.meta.shipType,
    };
    entry.billboard.position = pos;
    entry.billboard.rotation = rotation;
    if (entry.kind !== kind) {
      entry.kind = kind;
      applyStyle(entry);
    } else if (overlays.vesselSettings.colorBySpeed) {
      entry.billboard.color = billboardTint(entry.meta, entry.kind);
    }
  }

  if (selected.value?.mmsi === meta.mmsi) {
    selected.value = { ...entry.meta };
  }
}

/** Full sync — settings change, snapshot, or replace. */
function syncAllVisible() {
  rebuildFacets();
  const seen = new Set<string>();
  for (const v of lastBatchByMmsi.values()) {
    if (!passesFilter(v)) {
      removeVessel(v.mmsi);
      continue;
    }
    upsertVessel(v);
    seen.add(v.mmsi);
  }
  for (const mmsi of [...byMmsi.keys()]) {
    if (!seen.has(mmsi)) removeVessel(mmsi);
  }
  queueCullAll();
}

function applyBatch(list: LiveVesselFeature[], opts?: { replace?: boolean }) {
  if (!Array.isArray(list)) return;

  if (opts?.replace) {
    lastBatchByMmsi.clear();
    for (const v of list) lastBatchByMmsi.set(v.mmsi, v);
    syncAllVisible();
    return;
  }

  if (!list.length) return;

  for (const raw of list) {
    const prev = lastBatchByMmsi.get(raw.mmsi);
    const merged = prev ? mergeVessel(prev, raw) : raw;
    lastBatchByMmsi.set(merged.mmsi, merged);
    if (passesFilter(merged)) {
      upsertVessel(merged);
    } else {
      removeVessel(merged.mmsi);
    }
  }
  scheduleFacetRebuild();
}

function filterSig() {
  const s = overlays.vesselSettings;
  return JSON.stringify([s.phases, s.speeds, s.types, s.destinations]);
}

function reapplySettings() {
  if (!overlays.enabled.vessels) return;
  const sig = filterSig();
  if (sig !== lastFilterSig) {
    lastFilterSig = sig;
    syncAllVisible();
    return;
  }
  for (const entry of byMmsi.values()) {
    applyStyle(entry);
  }
}

function scheduleReapplySettings() {
  if (settingsTimer != null) window.clearTimeout(settingsTimer);
  settingsTimer = window.setTimeout(() => {
    settingsTimer = undefined;
    reapplySettings();
  }, 120);
}

/** Seed from ontology DB so the globe is not empty while waiting for WS batches. */
async function seedFromOntology() {
  try {
    const res = await searchObjects({ type: 'vessel', limit: 500 });
    const list = res.data?.data || [];
    const vessels: LiveVesselFeature[] = [];
    for (const o of list) {
      if (o.lat == null || o.lng == null) continue;
      const p = o.props || {};
      vessels.push({
        mmsi: String(p.mmsi || o.aliases?.find((a) => a.scheme === 'mmsi')?.value || o.id),
        name: o.name || '',
        lat: o.lat,
        lng: o.lng,
        sog: p.sog ?? null,
        cog: p.cog ?? null,
        heading: p.heading ?? null,
        navStatus: p.navStatus ?? null,
        shipType: p.shipType ?? null,
        callSign: String(p.callSign || ''),
        imo: String(p.imo || ''),
        destination: String(p.destination || ''),
        draught: p.draught ?? null,
        updatedAt: o.lastSeen || new Date().toISOString(),
      });
    }
    if (vessels.length) applyBatch(vessels, { replace: true });
    else cullAllOccluded();
  } catch (err) {
    console.warn('[vessels] ontology seed failed', err);
  }
}

function makeOccluder() {
  if (!isViewerAlive(props.viewer)) return null;
  return new C.EllipsoidalOccluder(
    C.Ellipsoid.WGS84,
    props.viewer.scene.camera.positionWC
  );
}

/** Full far-side hide — progressive so large AIS sets never lock the main thread. */
function cullAllOccluded() {
  if (!overlays.enabled.vessels || !isViewerAlive(props.viewer) || !byMmsi.size) return;
  const occluder = makeOccluder();
  if (!occluder) return;
  const entries = Array.from(byMmsi.values());
  const chunk = 800;
  let offset = 0;
  const step = () => {
    if (!overlays.enabled.vessels || !isViewerAlive(props.viewer)) return;
    const end = Math.min(offset + chunk, entries.length);
    for (let i = offset; i < end; i++) {
      const entry = entries[i];
      const p = entry.billboard?.position;
      if (p) entry.billboard.show = occluder.isPointVisible(p);
    }
    offset = end;
    if (offset < entries.length) {
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}

function queueCullAll() {
  if (cullAllQueued) return;
  cullAllQueued = true;
  requestAnimationFrame(() => {
    cullAllQueued = false;
    cullAllOccluded();
  });
}

/** Progressive pass while dragging the globe (cheap chunks). */
function cullOccludedChunk() {
  if (!wantLive || !isViewerAlive(props.viewer) || !byMmsi.size) return;
  const occluder = makeOccluder();
  if (!occluder) return;
  const n = byMmsi.size;
  const chunk = Math.min(500, n);
  let i = 0;
  let seen = 0;
  for (const entry of byMmsi.values()) {
    if (i++ < cullCursor) continue;
    const p = entry.billboard?.position;
    if (p) entry.billboard.show = occluder.isPointVisible(p);
    seen += 1;
    if (seen >= chunk) break;
  }
  cullCursor = n ? (cullCursor + chunk) % n : 0;
}

function bindPostRender() {
  unbindPostRender();
  if (!isViewerAlive(props.viewer)) return;
  cullTimer = window.setInterval(cullOccludedChunk, 400);
  // Use progressive cull on moveEnd — sync full pass used to freeze Chrome ("Wait").
  const onMoveEnd = () => queueCullAll();
  props.viewer.camera.moveEnd.addEventListener(onMoveEnd);
  removeMoveEnd = () => {
    try {
      props.viewer.camera.moveEnd.removeEventListener(onMoveEnd);
    } catch {
      // ignore
    }
  };
  // Hide far-side immediately when the layer turns on.
  queueCullAll();
}

function unbindPostRender() {
  if (cullTimer != null) {
    window.clearInterval(cullTimer);
    cullTimer = undefined;
  }
  removeMoveEnd?.();
  removeMoveEnd = null;
}

function send(type: string, payload: Record<string, unknown> = {}) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type, payload }));
  }
}

function handleMessage(event: MessageEvent) {
  let msg: any;
  try {
    msg = JSON.parse(String(event.data));
  } catch {
    return;
  }
  if (msg?.type === 'vessels.snapshot') {
    applyBatch(msg.payload?.vessels || [], { replace: true });
  } else if (msg?.type === 'vessels.batch') {
    applyBatch(msg.payload?.vessels || []);
  }
}

function scheduleReconnect() {
  if (!wantLive || reconnectTimer != null) return;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = undefined;
    if (wantLive) connectSocket();
  }, 3000);
}

function disconnectSocket() {
  if (reconnectTimer != null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
  }
  if (socket) {
    try {
      send('vessels:unsubscribe');
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.close();
    } catch {
      // ignore
    }
    socket = null;
  }
}

function connectSocket() {
  disconnectSocket();
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${protocol}//${window.location.host}/ws`;
  const ws = new WebSocket(url);
  socket = ws;

  ws.onopen = () => {
    send('vessels:subscribe');
  };
  ws.onmessage = handleMessage;
  ws.onclose = () => {
    socket = null;
    if (wantLive) scheduleReconnect();
  };
  ws.onerror = () => {
    // onclose will reconnect
  };
}

async function loadSnapshot(asOf: string) {
  const myGen = ++scrubGen;
  try {
    const res = await getObjectSnapshot({ asOf, type: 'vessel', limit: 800 });
    if (myGen !== scrubGen) return;
    if (!overlays.enabled.vessels || mission.isLive) return;
    clearGraphics();
    ensureCollection();
    const positions = res.data?.data?.positions || [];
    const list: LiveVesselFeature[] = [];
    for (const p of positions) {
      const mmsi = p.mmsi || p.objectId;
      if (!mmsi) continue;
      list.push({
        mmsi: String(mmsi),
        name: p.name || '',
        lat: p.lat,
        lng: p.lng,
        sog: p.sog,
        cog: p.cog,
        heading: p.heading,
        navStatus: p.navStatus,
        shipType: p.shipType,
        callSign: p.callSign || '',
        imo: p.imo || '',
        destination: p.destination || '',
        draught: p.draught,
        updatedAt: p.observedAt,
      });
    }
    applyBatch(list, { replace: true });
  } catch (err) {
    console.warn('[vessels] snapshot failed', err);
  }
}

function scheduleSnapshot() {
  if (scrubTimer != null) window.clearTimeout(scrubTimer);
  scrubTimer = window.setTimeout(() => {
    scrubTimer = undefined;
    if (!overlays.enabled.vessels || mission.isLive) return;
    void loadSnapshot(mission.asOfIso);
  }, 280);
}

function syncLayer(on: boolean) {
  if (!on) {
    wantLive = false;
    disconnectSocket();
    unbindPostRender();
    clearGraphics();
    appliedMode = null;
    return;
  }
  ensureCollection();
  bindPostRender();

  const nextMode = mission.isLive ? 'live' : 'scrub';
  const modeChanged = appliedMode !== nextMode;

  if (nextMode === 'live') {
    wantLive = true;
    if (modeChanged) {
      lastFilterSig = filterSig();
      clearGraphics();
      ensureCollection();
      void seedFromOntology();
      connectSocket();
    } else if (
      !socket ||
      (socket.readyState !== WebSocket.OPEN && socket.readyState !== WebSocket.CONNECTING)
    ) {
      connectSocket();
    }
    appliedMode = 'live';
    return;
  }

  // Scrub mode: freeze live AIS, show ontology observations ≤ asOf.
  wantLive = false;
  disconnectSocket();
  if (modeChanged) clearGraphics();
  appliedMode = 'scrub';
  scheduleSnapshot();
}

function onLeftClick(click: any) {
  if (!overlays.enabled.vessels || !isViewerAlive(props.viewer)) return;
  // drillPick: globe / other overlays can sit on top of a single pick.
  const hits = props.viewer.scene.drillPick(click.position, 8) || [];
  for (const hit of hits) {
    const id = hit?.id;
    if (!id || id.overlayType !== 'live-vessel') continue;
    const entry = byMmsi.get(String(id.mmsi));
    if (entry) {
      selected.value = { ...entry.meta };
      // W5: globe click → object page (popup remains for glance).
      selectedObject.openByAlias('mmsi', entry.meta.mmsi, {
        title: entry.meta.name || entry.meta.mmsi,
        lat: entry.meta.lat,
        lng: entry.meta.lng,
      });
      return;
    }
  }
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
  () => overlays.enabled.vessels,
  (on) => syncLayer(Boolean(on)),
  { immediate: true }
);

watch(
  () => overlays.vesselSettingsRevision,
  () => scheduleReapplySettings()
);

watch(
  () => mission.mode,
  () => {
    if (!overlays.enabled.vessels) return;
    syncLayer(true);
  }
);

watch(
  () => mission.missionTimeMs,
  () => {
    if (!overlays.enabled.vessels || mission.isLive) return;
    scheduleSnapshot();
  }
);

watch(
  () => props.viewer,
  () => {
    bindHandler();
    if (overlays.enabled.vessels) syncLayer(true);
  }
);

onMounted(() => {
  bindHandler();
});

onUnmounted(() => {
  wantLive = false;
  if (scrubTimer != null) window.clearTimeout(scrubTimer);
  if (facetTimer != null) window.clearTimeout(facetTimer);
  if (settingsTimer != null) window.clearTimeout(settingsTimer);
  unbindHandler();
  unbindPostRender();
  disconnectSocket();
  clearGraphics();
});
</script>
