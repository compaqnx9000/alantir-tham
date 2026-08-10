import { cellToBoundary, cellToLatLng } from 'h3-js';
import { publicUrl } from '@/utils/publicUrl';
import type { GpsInterferenceFeature, GpsInterferenceLevel } from '@/types/gpsInterference';

export const GPSJAM_MANIFEST_URL = '/gpsjam/data/manifest.csv';
export const GPSJAM_FALLBACK_URL = publicUrl('data/gps-interference-sample.json');

const MIN_AIRCRAFT = 3;

export function classifyLevel(pct: number): GpsInterferenceLevel | 'low' {
  if (pct > 10) return 'high';
  if (pct >= 2) return 'medium';
  return 'low';
}

export function styleForLevel(level: GpsInterferenceLevel) {
  if (level === 'high') {
    return { fill: '#e85d5d', outline: '#ff6b6b', size: 11 };
  }
  return { fill: '#e6a23c', outline: '#f0b85a', size: 9 };
}

function parseManifestLatestDate(text: string): string | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  // Skip header; take last non-suspect preferred, else last row.
  let lastOk: string | null = null;
  let lastAny: string | null = null;
  for (let i = 1; i < lines.length; i++) {
    const [date, suspect] = lines[i].split(',');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) continue;
    lastAny = date;
    if (String(suspect).toLowerCase() !== 'true') lastOk = date;
  }
  return lastOk || lastAny;
}

function mapHexRow(
  hex: string,
  good: number,
  bad: number,
  date: string
): GpsInterferenceFeature | null {
  const total = good + bad;
  if (total < MIN_AIRCRAFT) return null;
  const pct = (100 * bad) / total;
  const level = classifyLevel(pct);
  if (level === 'low') return null;

  try {
    const [lat, lng] = cellToLatLng(hex);
    if (![lat, lng].every(Number.isFinite)) return null;
    if (Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01) return null;
    const boundary = cellToBoundary(hex) as Array<[number, number]>;
    const ring: Array<[number, number]> = boundary.map(([la, lo]) => [lo, la]);
    // Close ring for Cesium polyline
    if (ring.length && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) {
      ring.push([ring[0][0], ring[0][1]]);
    }
    return {
      id: hex,
      hex,
      level,
      pct: Math.round(pct * 10) / 10,
      goodAircraft: good,
      badAircraft: bad,
      totalAircraft: total,
      date,
      lat,
      lng,
      ring,
    };
  } catch {
    return null;
  }
}

export function parseGpsJamCsv(text: string, date: string): GpsInterferenceFeature[] {
  const lines = text.split(/\r?\n/);
  const out: GpsInterferenceFeature[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('hex,')) continue;
    const parts = line.split(',');
    if (parts.length < 3) continue;
    const hex = parts[0].trim();
    const good = Number(parts[1]);
    const bad = Number(parts[2]);
    if (!hex || !Number.isFinite(good) || !Number.isFinite(bad)) continue;
    const feat = mapHexRow(hex, good, bad, date);
    if (feat) out.push(feat);
  }
  // High first for draw/pick priority feel
  out.sort((a, b) => (a.level === b.level ? b.pct - a.pct : a.level === 'high' ? -1 : 1));
  return out;
}

export function mapGpsJamSample(raw: unknown): GpsInterferenceFeature[] {
  const list = Array.isArray(raw) ? raw : (raw as any)?.hexes || [];
  const date = String((raw as any)?.date || '');
  const out: GpsInterferenceFeature[] = [];
  for (const row of list) {
    const hex = String(row.hex || row.id || '');
    const good = Number(row.goodAircraft ?? row.count_good_aircraft ?? 0);
    const bad = Number(row.badAircraft ?? row.count_bad_aircraft ?? 0);
    const feat = mapHexRow(hex, good, bad, String(row.date || date));
    if (feat) out.push(feat);
  }
  return out;
}

async function fetchText(url: string, timeoutMs = 20000): Promise<string> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`GPS jam fetch failed (${res.status}): ${url}`);
    return res.text();
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GPS jam fallback failed (${res.status})`);
  return res.json();
}

/**
 * Live gpsjam.org (ADS-B Exchange derived) → bundled sample fallback.
 */
export async function fetchGpsInterferenceFeatures(): Promise<{
  list: GpsInterferenceFeature[];
  date: string;
  source: 'gpsjam' | 'fallback';
}> {
  try {
    const manifest = await fetchText(GPSJAM_MANIFEST_URL, 12000);
    const date = parseManifestLatestDate(manifest);
    if (!date) throw new Error('gpsjam manifest had no date');
    const csv = await fetchText(`/gpsjam/data/${date}-h3_4.csv`, 45000);
    const list = parseGpsJamCsv(csv, date);
    if (!list.length) throw new Error('gpsjam CSV produced no medium/high cells');
    return { list, date, source: 'gpsjam' };
  } catch (err) {
    console.warn('[gps] gpsjam.org unavailable', err);
  }

  const raw = await fetchJson(GPSJAM_FALLBACK_URL);
  const list = mapGpsJamSample(raw);
  if (!list.length) throw new Error('GPS interference fallback empty');
  const date = String((raw as any)?.date || list[0]?.date || '');
  return { list, date, source: 'fallback' };
}
