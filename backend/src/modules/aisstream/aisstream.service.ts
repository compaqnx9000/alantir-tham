import WebSocket, { type RawData } from 'ws';
import { backfillBoundForLinks, upsertVesselBatch } from '../ontology/ontology.service';

const AISSTREAM_URL = 'wss://stream.aisstream.io/v0/stream';
const FLUSH_MS = 1500;
const PERSIST_MS = 10000;
const MAX_VESSELS = 8000;
const PERSIST_BATCH = 120;
const DEMO_FALLBACK_MS = 12000;
const DEMO_TICK_MS = 2000;
/** Worldwide bbox — AISStream uses [[sw], [ne]] as [lat, lon]. */
const DEFAULT_BBOX: number[][][] = [
  [
    [-90, -180],
    [90, 180],
  ],
];

export interface LiveVessel {
  mmsi: string;
  name: string;
  lat: number;
  lng: number;
  sog: number | null;
  cog: number | null;
  heading: number | null;
  navStatus: number | null;
  shipType: number | null;
  callSign: string;
  imo: string;
  destination: string;
  draught: number | null;
  updatedAt: string;
}

let upstream: WebSocket | null = null;
let subscriberCount = 0;
let reconnectTimer: NodeJS.Timeout | null = null;
let flushTimer: NodeJS.Timeout | null = null;
let persistTimer: NodeJS.Timeout | null = null;
let demoFallbackTimer: NodeJS.Timeout | null = null;
let demoTickTimer: NodeJS.Timeout | null = null;
let intentionalClose = false;
let persisting = false;
let upstreamMsgCount = 0;
let demoMode = false;
/** Injected from websocket module to avoid circular imports. */
let broadcaster: ((type: string, payload: any) => void) | null = null;

const vessels = new Map<string, LiveVessel>();
const dirty = new Set<string>();
/** MMSIs waiting to be written into ontology tables. */
const persistDirty = new Set<string>();

type DemoTrack = {
  mmsi: string;
  name: string;
  lat: number;
  lng: number;
  sog: number;
  cog: number;
  shipType: number;
  destination: string;
};

const demoTracks: DemoTrack[] = [];

export function setVesselBroadcaster(fn: (type: string, payload: any) => void) {
  broadcaster = fn;
}

function apiKey(): string {
  return (process.env.AISSTREAM_API_KEY || '').trim();
}

function forceDemo(): boolean {
  const v = (process.env.ENABLE_VESSEL_DEMO || '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function numOrNull(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function ensureVessel(mmsi: string): LiveVessel {
  let v = vessels.get(mmsi);
  if (!v) {
    v = {
      mmsi,
      name: '',
      lat: 0,
      lng: 0,
      sog: null,
      cog: null,
      heading: null,
      navStatus: null,
      shipType: null,
      callSign: '',
      imo: '',
      destination: '',
      draught: null,
      updatedAt: new Date().toISOString(),
    };
    vessels.set(mmsi, v);
  }
  return v;
}

function pruneIfNeeded() {
  if (vessels.size <= MAX_VESSELS) return;
  const sorted = [...vessels.values()].sort(
    (a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt)
  );
  const drop = sorted.slice(0, vessels.size - MAX_VESSELS);
  for (const v of drop) {
    vessels.delete(v.mmsi);
    dirty.delete(v.mmsi);
  }
}

function handleUpstreamMessage(raw: RawData) {
  let msg: any;
  try {
    msg = JSON.parse(String(raw));
  } catch {
    return;
  }

  // Real AIS data arrived — stop demo fallback.
  if (demoMode) stopDemoMode('live AIS data received');

  const type = String(msg?.MessageType || '');
  const meta = msg?.MetaData || {};
  const mmsi = String(meta.MMSI ?? msg?.Message?.PositionReport?.UserID ?? '').trim();
  if (!mmsi) return;

  const vessel = ensureVessel(mmsi);
  vessel.updatedAt = new Date().toISOString();

  if (meta.ShipName) vessel.name = String(meta.ShipName).trim();
  const metaLat = numOrNull(meta.latitude);
  const metaLng = numOrNull(meta.longitude);
  if (metaLat != null && metaLng != null) {
    vessel.lat = metaLat;
    vessel.lng = metaLng;
  }

  if (type === 'PositionReport') {
    const pr = msg?.Message?.PositionReport || {};
    const lat = numOrNull(pr.Latitude) ?? metaLat;
    const lng = numOrNull(pr.Longitude) ?? metaLng;
    if (lat == null || lng == null) return;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    vessel.lat = lat;
    vessel.lng = lng;
    vessel.sog = numOrNull(pr.Sog);
    vessel.cog = numOrNull(pr.Cog);
    vessel.heading = numOrNull(pr.TrueHeading);
    vessel.navStatus = numOrNull(pr.NavigationalStatus);
  } else if (type === 'ShipStaticData') {
    const sd = msg?.Message?.ShipStaticData || {};
    if (sd.Name) vessel.name = String(sd.Name).trim();
    if (sd.CallSign) vessel.callSign = String(sd.CallSign).trim();
    if (sd.Destination) vessel.destination = String(sd.Destination).trim();
    vessel.shipType = numOrNull(sd.Type);
    vessel.draught = numOrNull(sd.MaximumStaticDraught);
    const imo = sd.ImoNumber ?? sd.IMO;
    if (imo != null && Number(imo) > 0) vessel.imo = String(imo);
    if (!Number.isFinite(vessel.lat) || !Number.isFinite(vessel.lng)) {
      if (metaLat == null || metaLng == null) return;
    }
  } else {
    return;
  }

  if (!Number.isFinite(vessel.lat) || !Number.isFinite(vessel.lng)) return;
  dirty.add(mmsi);
  persistDirty.add(mmsi);
  pruneIfNeeded();
}

function flushDirty() {
  if (!dirty.size || subscriberCount <= 0) {
    dirty.clear();
    return;
  }
  const batch: LiveVessel[] = [];
  for (const mmsi of dirty) {
    const v = vessels.get(mmsi);
    if (v && Number.isFinite(v.lat) && Number.isFinite(v.lng)) batch.push({ ...v });
  }
  dirty.clear();
  if (!batch.length || !broadcaster) return;
  broadcaster('vessels.batch', {
    vessels: batch,
    totalTracked: vessels.size,
    demo: demoMode,
  });
}

async function flushPersist() {
  if (persisting || !persistDirty.size || demoMode) return;
  persisting = true;
  try {
    const mmsis = [...persistDirty].slice(0, PERSIST_BATCH);
    for (const m of mmsis) persistDirty.delete(m);
    const batch = mmsis
      .map((m) => vessels.get(m))
      .filter((v): v is LiveVessel => Boolean(v && Number.isFinite(v.lat) && Number.isFinite(v.lng)));
    if (!batch.length) return;
    const n = await upsertVesselBatch(batch, PERSIST_BATCH);
    if (n > 0) {
      console.log(`[ontology] persisted ${n} vessels (queue=${persistDirty.size})`);
    }
  } catch (err: any) {
    console.warn('[ontology] persist flush failed', err?.message);
  } finally {
    persisting = false;
  }
}

function startFlush() {
  if (flushTimer) return;
  flushTimer = setInterval(flushDirty, FLUSH_MS);
  if (!persistTimer) {
    persistTimer = setInterval(() => {
      void flushPersist();
    }, PERSIST_MS);
  }
}

function stopFlush() {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  if (persistTimer) {
    clearInterval(persistTimer);
    persistTimer = null;
  }
}

function clearReconnect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function clearDemoFallbackTimer() {
  if (demoFallbackTimer) {
    clearTimeout(demoFallbackTimer);
    demoFallbackTimer = null;
  }
}

function scheduleReconnect() {
  clearReconnect();
  if (subscriberCount <= 0 || intentionalClose) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (subscriberCount > 0) connectUpstream();
  }, 5000);
}

function scheduleDemoFallback(reason: string) {
  clearDemoFallbackTimer();
  if (forceDemo()) {
    startDemoMode(reason);
    return;
  }
  demoFallbackTimer = setTimeout(() => {
    demoFallbackTimer = null;
    if (subscriberCount <= 0 || intentionalClose) return;
    if (upstreamMsgCount > 0 || vessels.size > 0) return;
    startDemoMode(reason);
  }, DEMO_FALLBACK_MS);
}

function buildDemoTracks(): DemoTrack[] {
  const corridors: Array<{
    lat: number;
    lng: number;
    name: string;
    dest: string;
    count: number;
  }> = [
    { lat: 1.2, lng: 103.8, name: 'SG Strait', dest: 'SINGAPORE', count: 40 },
    { lat: 22.3, lng: 114.1, name: 'HK Approaches', dest: 'HONG KONG', count: 25 },
    { lat: 31.2, lng: 121.8, name: 'Shanghai', dest: 'SHANGHAI', count: 30 },
    { lat: 35.0, lng: 129.0, name: 'Busan', dest: 'BUSAN', count: 20 },
    { lat: 1.5, lng: 104.5, name: 'Malacca E', dest: 'PORT KLANG', count: 25 },
  ];
  const types = [70, 71, 72, 80, 81, 60, 30, 52];
  const out: DemoTrack[] = [];
  let i = 0;
  for (const c of corridors) {
    for (let k = 0; k < c.count; k++) {
      i += 1;
      const mmsi = String(900000000 + i);
      out.push({
        mmsi,
        name: `DEMO ${c.name} ${String(k + 1).padStart(2, '0')}`,
        lat: c.lat + (Math.random() - 0.5) * 1.2,
        lng: c.lng + (Math.random() - 0.5) * 1.6,
        sog: 4 + Math.random() * 14,
        cog: Math.random() * 360,
        shipType: types[i % types.length],
        destination: c.dest,
      });
    }
  }
  return out;
}

function tickDemo() {
  if (!demoMode || subscriberCount <= 0) return;
  const dtHours = DEMO_TICK_MS / 3600000;
  for (const t of demoTracks) {
    const distDeg = (t.sog * 1.852 * dtHours) / 111;
    const rad = (t.cog * Math.PI) / 180;
    t.lat += distDeg * Math.cos(rad);
    t.lng += distDeg * Math.sin(rad) / Math.max(0.2, Math.cos((t.lat * Math.PI) / 180));
    // Soft bounce inside corridor bands
    if (t.lat > 50 || t.lat < -10 || t.lng > 150 || t.lng < 90) {
      t.cog = (t.cog + 140 + Math.random() * 40) % 360;
    }
    const v = ensureVessel(t.mmsi);
    v.name = t.name;
    v.lat = t.lat;
    v.lng = t.lng;
    v.sog = t.sog;
    v.cog = t.cog;
    v.heading = t.cog;
    v.navStatus = 0;
    v.shipType = t.shipType;
    v.destination = t.destination;
    v.callSign = `D${t.mmsi.slice(-4)}`;
    v.updatedAt = new Date().toISOString();
    dirty.add(t.mmsi);
  }
}

function startDemoMode(reason: string) {
  if (demoMode) return;
  demoMode = true;
  clearDemoFallbackTimer();
  if (!demoTracks.length) {
    demoTracks.push(...buildDemoTracks());
  }
  console.warn(`[AISStream] starting DEMO vessels (${demoTracks.length}) — ${reason}`);
  startFlush();
  tickDemo();
  flushDirty();
  if (!demoTickTimer) {
    demoTickTimer = setInterval(tickDemo, DEMO_TICK_MS);
  }
}

function stopDemoMode(reason: string) {
  if (!demoMode) return;
  demoMode = false;
  if (demoTickTimer) {
    clearInterval(demoTickTimer);
    demoTickTimer = null;
  }
  console.log(`[AISStream] demo mode stopped — ${reason}`);
}

function connectUpstream() {
  startFlush();

  if (forceDemo()) {
    startDemoMode('ENABLE_VESSEL_DEMO=true');
    return;
  }

  const key = apiKey();
  if (!key) {
    console.warn('[AISStream] AISSTREAM_API_KEY is not set — using demo vessels');
    startDemoMode('missing API key');
    return;
  }
  if (
    upstream &&
    (upstream.readyState === WebSocket.OPEN ||
      upstream.readyState === WebSocket.CONNECTING)
  ) {
    return;
  }

  intentionalClose = false;
  upstreamMsgCount = 0;
  const ws = new WebSocket(AISSTREAM_URL);
  upstream = ws;

  ws.on('open', () => {
    console.log('[AISStream] upstream connected');
    ws.send(
      JSON.stringify({
        APIKey: key,
        BoundingBoxes: DEFAULT_BBOX,
        FilterMessageTypes: ['PositionReport', 'ShipStaticData'],
      })
    );
    scheduleDemoFallback('no AIS messages after connect');
  });

  ws.on('message', (data) => {
    upstreamMsgCount += 1;
    clearDemoFallbackTimer();
    if (upstreamMsgCount <= 3) {
      console.log(`[AISStream] msg#${upstreamMsgCount} ${String(data).slice(0, 240)}`);
    } else if (upstreamMsgCount === 50 || upstreamMsgCount % 500 === 0) {
      console.log(`[AISStream] received ${upstreamMsgCount} msgs, tracked=${vessels.size}`);
    }
    handleUpstreamMessage(data);
  });

  ws.on('close', (code, reason) => {
    console.warn(
      `[AISStream] upstream closed code=${code} reason=${String(reason || '')} msgs=${upstreamMsgCount}`
    );
    if (upstream === ws) upstream = null;
    if (subscriberCount > 0 && !intentionalClose) {
      if (upstreamMsgCount === 0 && !demoMode) {
        startDemoMode('AIS upstream closed with no data');
      }
      scheduleReconnect();
    }
  });

  ws.on('error', (err) => {
    console.warn('[AISStream] upstream error', err.message);
  });
}

function disconnectUpstream() {
  intentionalClose = true;
  clearReconnect();
  clearDemoFallbackTimer();
  stopDemoMode('no subscribers');
  stopFlush();
  dirty.clear();
  if (upstream) {
    try {
      upstream.close();
    } catch {
      // ignore
    }
    upstream = null;
  }
}

let boundForBackfillDone = false;

/** Called when a frontend client enables LIVE VESSELS. */
export function addVesselSubscriber() {
  subscriberCount += 1;
  if (subscriberCount === 1) {
    connectUpstream();
  }
  if (!boundForBackfillDone) {
    boundForBackfillDone = true;
    void backfillBoundForLinks(400)
      .then((n) => {
        if (n > 0) console.log(`[ontology] backfilled ${n} bound_for links`);
      })
      .catch((err) => {
        console.warn('[ontology] bound_for backfill failed', err?.message);
        boundForBackfillDone = false;
      });
  }
  const snapshot = [...vessels.values()]
    .filter((v) => Number.isFinite(v.lat) && Number.isFinite(v.lng))
    .slice(-2000);
  return {
    subscriberCount,
    snapshot,
    totalTracked: vessels.size,
    demo: demoMode,
  };
}

/** Called when a frontend client disables LIVE VESSELS / disconnects. */
export function removeVesselSubscriber() {
  subscriberCount = Math.max(0, subscriberCount - 1);
  if (subscriberCount === 0) {
    disconnectUpstream();
  }
  return { subscriberCount };
}
