import WebSocket, { type RawData } from 'ws';
import { backfillBoundForLinks, upsertVesselBatch } from '../ontology/ontology.service';

const AISSTREAM_URL = 'wss://stream.aisstream.io/v0/stream';
const FLUSH_MS = 1500;
const PERSIST_MS = 10000;
const MAX_VESSELS = 8000;
const PERSIST_BATCH = 120;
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
let intentionalClose = false;
let persisting = false;
/** Injected from websocket module to avoid circular imports. */
let broadcaster: ((type: string, payload: any) => void) | null = null;

const vessels = new Map<string, LiveVessel>();
const dirty = new Set<string>();
/** MMSIs waiting to be written into ontology tables. */
const persistDirty = new Set<string>();

export function setVesselBroadcaster(fn: (type: string, payload: any) => void) {
  broadcaster = fn;
}

function apiKey(): string {
  return (process.env.AISSTREAM_API_KEY || '').trim();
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
    // Static-only updates without a known position are not drawable yet.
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
  });
}

async function flushPersist() {
  if (persisting || !persistDirty.size) return;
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

function scheduleReconnect() {
  clearReconnect();
  if (subscriberCount <= 0 || intentionalClose) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (subscriberCount > 0) connectUpstream();
  }, 5000);
}

function connectUpstream() {
  const key = apiKey();
  if (!key) {
    console.warn('[AISStream] AISSTREAM_API_KEY is not set');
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
    startFlush();
  });

  ws.on('message', (data) => handleUpstreamMessage(data));

  ws.on('close', () => {
    console.warn('[AISStream] upstream closed');
    if (upstream === ws) upstream = null;
    if (subscriberCount > 0 && !intentionalClose) scheduleReconnect();
  });

  ws.on('error', (err) => {
    console.warn('[AISStream] upstream error', err.message);
  });
}

function disconnectUpstream() {
  intentionalClose = true;
  clearReconnect();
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
  // Snapshot helps the new client paint immediately.
  const snapshot = [...vessels.values()]
    .filter((v) => Number.isFinite(v.lat) && Number.isFinite(v.lng))
    .slice(-2000);
  return {
    subscriberCount,
    snapshot,
    totalTracked: vessels.size,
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
