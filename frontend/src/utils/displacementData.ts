import type { DisplacementFeature } from '@/types/displacement';
import { publicUrl } from '@/utils/publicUrl';

/** Gridline mirror of displacement feed (same pattern as conflict / FIRMS). */
export const DISPLACEMENT_LIVE_URL = '/gridline/api/displacement';

/**
 * IDMC Internal Displacement Updates (open / public, last ~180 days).
 * Prefer when reachable; Gridline is a thinner mirror of similar fields.
 */
export const DISPLACEMENT_IDMC_URL = '/idmc/data/idus_view_flat';

export const DISPLACEMENT_FALLBACK_URL = publicUrl('data/displacement-events.json');

function numOrNull(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function isValidCoord(lat: number, lng: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  return true;
}

function normalizeList(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.data)) return o.data;
    if (Array.isArray(o.features)) {
      return (o.features as any[]).map((f) => ({
        ...(f?.properties || {}),
        latitude: f?.geometry?.coordinates?.[1] ?? f?.properties?.latitude,
        longitude: f?.geometry?.coordinates?.[0] ?? f?.properties?.longitude,
      }));
    }
    if (Array.isArray(o.results)) return o.results;
  }
  return [];
}

/** Map Gridline or IDMC IDU row → feature. */
export function mapDisplacementRow(p: any, index: number, source: string): DisplacementFeature | null {
  const lat = Number(p.latitude ?? p.lat ?? p.Latitude);
  const lng = Number(p.longitude ?? p.lng ?? p.lon ?? p.Longitude);
  if (!isValidCoord(lat, lng)) return null;

  const figure = numOrNull(p.figure ?? p.new_displacements ?? p.displaced);
  const year = numOrNull(p.year);

  return {
    id: String(p.id ?? p.event_id ?? `disp-${index}`),
    country: String(p.country ?? p.Country ?? ''),
    iso3: String(p.iso3 ?? p.ISO3 ?? ''),
    displacementType: String(
      p.displacementType ?? p.displacement_type ?? p.cause ?? 'Unknown'
    ),
    figure,
    eventName: String(p.eventName ?? p.event_name ?? p.name ?? ''),
    category: String(p.category ?? ''),
    subcategory: String(p.subcategory ?? ''),
    type: String(p.type ?? ''),
    subtype: String(p.subtype ?? ''),
    startDate: String(
      p.displacementStartDate ?? p.displacement_start_date ?? p.startDate ?? ''
    ),
    endDate: String(
      p.displacementEndDate ?? p.displacement_end_date ?? p.endDate ?? ''
    ),
    reportDate: String(
      p.displacementDate ?? p.displacement_date ?? p.reportDate ?? ''
    ),
    year,
    lat,
    lng,
    source,
  };
}

export function mapDisplacementList(raw: unknown, source: string): DisplacementFeature[] {
  return normalizeList(raw)
    .map((p, i) => mapDisplacementRow(p, i, source))
    .filter(Boolean) as DisplacementFeature[];
}

async function fetchJson(url: string, timeoutMs = 12000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Displacement fetch failed (${res.status}): ${url}`);
    return res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Prefer open IDMC IDU (short timeout) → Gridline mirror → bundled sample.
 */
export async function fetchDisplacementFeatures(): Promise<{
  list: DisplacementFeature[];
  source: 'idmc' | 'gridline' | 'fallback';
}> {
  try {
    const raw = await fetchJson(DISPLACEMENT_IDMC_URL, 5000);
    const list = mapDisplacementList(raw, 'IDMC IDU');
    if (list.length) return { list, source: 'idmc' };
  } catch (err) {
    console.warn('[displace] IDMC unavailable', err);
  }

  try {
    const raw = await fetchJson(DISPLACEMENT_LIVE_URL, 12000);
    const list = mapDisplacementList(raw, 'Gridline');
    if (list.length) return { list, source: 'gridline' };
  } catch (err) {
    console.warn('[displace] Gridline unavailable', err);
  }

  const raw = await fetchJson(DISPLACEMENT_FALLBACK_URL, 8000);
  const list = mapDisplacementList(raw, 'Local sample');
  if (!list.length) throw new Error('Displacement fallback empty');
  return { list, source: 'fallback' };
}

/** Canonical filter / legend keys. */
export type DisplaceTypeKey = 'Conflict' | 'Disaster' | 'Development';

export const DISPLACE_TYPE_KEYS: DisplaceTypeKey[] = [
  'Conflict',
  'Disaster',
  'Development',
];

export const DISPLACE_TYPE_COLORS: Record<DisplaceTypeKey, string> = {
  Conflict: '#e85d5d',
  Disaster: '#e6a23c',
  Development: '#f1c40f',
};

export function displaceTypeKey(type: string): DisplaceTypeKey {
  const t = (type || '').toLowerCase();
  if (t.includes('conflict') || t.includes('violence')) return 'Conflict';
  if (t.includes('disaster') || t.includes('weather') || t.includes('flood')) {
    return 'Disaster';
  }
  return 'Development';
}

export function styleForDisplacement(type: string, figure: number | null) {
  const key = displaceTypeKey(type);
  const fill = DISPLACE_TYPE_COLORS[key];
  const large = figure != null && figure >= 50_000;
  const base = key === 'Conflict' ? 11 : key === 'Disaster' ? 10 : 9;
  return {
    fill,
    outline: fill,
    size: large ? base + 3 : base,
  };
}
