import { publicUrl } from '@/utils/publicUrl';

/** FIRMS fire points: live Gridline API with bundled sample fallback. */

export const FIRMS_LIVE_URL =
  '/gridline/api/firms?source=VIIRS_SNPP_NRT&days=1';

/** Snapshot saved under public/data for when the API is down. */
export const FIRMS_FALLBACK_URL = publicUrl('data/firms-viirs-snpp-nrt-1d.json');

export function normalizeFirmsList(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.data)) return o.data;
    if (Array.isArray(o.fires)) return o.fires;
  }
  return [];
}

function looksLikeFirms(list: any[]): boolean {
  if (!list.length) return false;
  const p = list[0];
  return (
    p != null &&
    (p.latitude != null || p.lat != null) &&
    (p.longitude != null || p.lng != null || p.lon != null)
  );
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`FIRMS fetch failed (${res.status}): ${url}`);
  return res.json();
}

/**
 * Prefer live Gridline FIRMS; on network/HTTP failure use the bundled
 * `public/data/firms-viirs-snpp-nrt-1d.json` template.
 * @param days 1–10 NRT window (scrub expands beyond 1d when range is longer).
 */
export async function fetchFirmsPoints(
  days = 1
): Promise<{ list: any[]; fromFallback: boolean; days: number }> {
  const d = Math.min(10, Math.max(1, Math.round(days) || 1));
  const liveUrl = `/gridline/api/firms?source=VIIRS_SNPP_NRT&days=${d}`;
  try {
    const raw = await fetchJson(liveUrl);
    const list = normalizeFirmsList(raw);
    if (looksLikeFirms(list)) return { list, fromFallback: false, days: d };
    throw new Error('FIRMS live response had no usable points');
  } catch (err) {
    console.warn('[FIRMS] live API unavailable, using local template', err);
    const raw = await fetchJson(FIRMS_FALLBACK_URL);
    const list = normalizeFirmsList(raw);
    if (!looksLikeFirms(list)) {
      throw new Error('FIRMS fallback template missing or invalid');
    }
    return { list, fromFallback: true, days: d };
  }
}
