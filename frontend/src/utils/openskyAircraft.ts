/** OpenSky Network state vectors (ADS-B) with viewport bbox + rate-aware polling. */

import type { LiveAircraftFeature } from '@/types/liveAircraft';
import {
  clearOpenSkyToken,
  getOpenSkyAccessToken,
  hasOpenSkyCredentials,
} from '@/utils/openskyAuth';

export const OPENSKY_STATES_URL = '/opensky/api/states/all';
export const OPENSKY_NETWORK_URL = 'https://opensky-network.org/';

/** Floor for anonymous polling. Authenticated accounts may go lower. */
export const OPENSKY_MIN_POLL_MS = 30_000;
export const OPENSKY_MIN_POLL_AUTH_MS = 15_000;

export interface OpenSkyBbox {
  lamin: number;
  lomin: number;
  lamax: number;
  lomax: number;
}

export interface OpenSkyFetchResult {
  aircraft: LiveAircraftFeature[];
  rateLimited: boolean;
  /** Suggested wait before next attempt (ms). */
  retryAfterMs: number;
}

interface OpenSkyStatesResponse {
  time?: number;
  states?: (Array<string | number | boolean | null | number[]> | null)[] | null;
}

function numOrNull(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function strOrEmpty(v: unknown): string {
  if (v == null) return '';
  return String(v).trim();
}

/** Approx area in square degrees (ignores dateline wrap). */
export function bboxAreaSqDeg(b: OpenSkyBbox): number {
  const dLat = Math.max(0, b.lamax - b.lamin);
  let dLon = b.lomax - b.lomin;
  if (dLon < 0) dLon += 360;
  return dLat * dLon;
}

export function isValidOpenSkyBbox(b: OpenSkyBbox | null | undefined): b is OpenSkyBbox {
  if (!b) return false;
  if (![b.lamin, b.lamax, b.lomin, b.lomax].every(Number.isFinite)) return false;
  if (b.lamax <= b.lamin) return false;
  // Dateline wrap → OpenSky needs split queries; skip global burn.
  if (b.lomax <= b.lomin) return false;
  return true;
}

function normalizeLon(lon: number) {
  return ((lon + 540) % 360) - 180;
}

/**
 * Cap bbox so we never query near-global (was lamin=-85…85, lomin=-180…180 → 429).
 * Max ~10°×10° ≈ 100 sq° → 2 credits (≤25 sq° = 1 credit when zoomed in).
 */
export const OPENSKY_MAX_HALF_DEG = 5;

export function clampOpenSkyBbox(
  b: OpenSkyBbox,
  centerLat?: number,
  centerLon?: number
): OpenSkyBbox {
  const dLat = b.lamax - b.lamin;
  const dLon = b.lomax - b.lomin;
  const area = bboxAreaSqDeg(b);
  if (dLat <= OPENSKY_MAX_HALF_DEG * 2 && dLon <= OPENSKY_MAX_HALF_DEG * 2 && area <= 100) {
    return b;
  }
  const lat = centerLat ?? (b.lamin + b.lamax) / 2;
  const lon = centerLon ?? normalizeLon((b.lomin + b.lomax) / 2);
  const half = OPENSKY_MAX_HALF_DEG;
  let lomin = normalizeLon(lon - half);
  let lomax = normalizeLon(lon + half);
  if (lomax <= lomin) {
    lomin = Math.max(-180, lon - half);
    lomax = Math.min(180, lon + half);
  }
  return {
    lamin: Math.max(-85, lat - half),
    lamax: Math.min(85, lat + half),
    lomin,
    lomax,
  };
}

/**
 * Poll interval. Anonymous ~400 credits/day; registered ~4000.
 * Bbox ≤25°² ≈ 1 credit; keep cadence conservative either way.
 */
export function openskyPollIntervalMs(bbox: OpenSkyBbox | null): number {
  const auth = hasOpenSkyCredentials();
  const min = auth ? OPENSKY_MIN_POLL_AUTH_MS : OPENSKY_MIN_POLL_MS;
  if (!isValidOpenSkyBbox(bbox)) return auth ? 60_000 : 90_000;
  const area = bboxAreaSqDeg(bbox);
  if (area > 400) return auth ? 45_000 : 60_000;
  if (area > 100) return auth ? 30_000 : 45_000;
  if (area > 25) return auth ? 20_000 : 35_000;
  return min;
}

export function openskyMinPollMs(): number {
  return hasOpenSkyCredentials() ? OPENSKY_MIN_POLL_AUTH_MS : OPENSKY_MIN_POLL_MS;
}

export function parseOpenSkyStates(raw: OpenSkyStatesResponse): LiveAircraftFeature[] {
  const rows = raw?.states;
  if (!Array.isArray(rows)) return [];
  const timeSec = numOrNull(raw.time);
  const updatedAt =
    timeSec != null
      ? new Date(timeSec * 1000).toISOString()
      : new Date().toISOString();

  const out: LiveAircraftFeature[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 12) continue;
    const icao24 = strOrEmpty(row[0]).toLowerCase();
    if (!icao24) continue;
    const lng = numOrNull(row[5]);
    const lat = numOrNull(row[6]);
    if (lat == null || lng == null) continue;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;

    out.push({
      icao24,
      callsign: strOrEmpty(row[1]),
      originCountry: strOrEmpty(row[2]),
      lat,
      lng,
      baroAltitudeM: numOrNull(row[7]),
      onGround: Boolean(row[8]),
      velocityMs: numOrNull(row[9]),
      trueTrack: numOrNull(row[10]),
      verticalRateMs: numOrNull(row[11]),
      geoAltitudeM: numOrNull(row[13]),
      squawk: strOrEmpty(row[14]),
      lastContact: numOrNull(row[4]),
      updatedAt,
    });
  }
  return out;
}

function retryAfterMsFromResponse(res: Response, fallback: number): number {
  const h = res.headers.get('X-Rate-Limit-Retry-After-Seconds')
    || res.headers.get('Retry-After');
  const sec = Number(h);
  if (Number.isFinite(sec) && sec > 0) return Math.max(fallback, sec * 1000);
  return fallback;
}

/**
 * Fetch states for a viewport bbox only (no global dump).
 * Without a valid bbox, returns empty and asks caller to wait longer.
 * Uses OAuth2 Bearer when VITE_OPENSKY_CLIENT_ID/SECRET are set.
 */
export async function fetchOpenSkyStates(
  bbox?: OpenSkyBbox | null
): Promise<OpenSkyFetchResult> {
  if (!isValidOpenSkyBbox(bbox)) {
    return { aircraft: [], rateLimited: false, retryAfterMs: 90_000 };
  }

  const url = new URL(OPENSKY_STATES_URL, window.location.origin);
  url.searchParams.set('lamin', String(bbox.lamin));
  url.searchParams.set('lamax', String(bbox.lamax));
  url.searchParams.set('lomin', String(bbox.lomin));
  url.searchParams.set('lomax', String(bbox.lomax));

  return fetchOpenSkyUrl(url, bbox);
}

/**
 * One-shot global /states/all (no bbox). Costs 4 OpenSky credits.
 * Do not poll this automatically — only user-triggered.
 */
export async function fetchOpenSkyStatesGlobal(): Promise<OpenSkyFetchResult> {
  const url = new URL(OPENSKY_STATES_URL, window.location.origin);
  return fetchOpenSkyUrl(url, null);
}

async function fetchOpenSkyUrl(
  url: URL,
  bbox: OpenSkyBbox | null
): Promise<OpenSkyFetchResult> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = await getOpenSkyAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res = await fetch(url.toString(), { headers });
  if (res.status === 401 && token) {
    clearOpenSkyToken();
    const again = await getOpenSkyAccessToken();
    if (again) {
      headers.Authorization = `Bearer ${again}`;
      res = await fetch(url.toString(), { headers });
    }
  }

  if (res.status === 429) {
    return {
      aircraft: [],
      rateLimited: true,
      retryAfterMs: retryAfterMsFromResponse(res, 120_000),
    };
  }
  if (!res.ok) {
    throw new Error(`OpenSky HTTP ${res.status}`);
  }
  const json = (await res.json()) as OpenSkyStatesResponse;
  return {
    aircraft: parseOpenSkyStates(json),
    rateLimited: false,
    retryAfterMs: bbox ? openskyPollIntervalMs(bbox) : 180_000,
  };
}
