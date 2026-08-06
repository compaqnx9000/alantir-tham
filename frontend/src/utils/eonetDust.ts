import type { DustHazeFeature } from '@/types/dustHaze';

/** NASA EONET Dust and Haze (proxied; also allows direct CORS). */
export const EONET_DUST_URL =
  '/eonet/api/v3/events?category=dustHaze&status=all&limit=100';

function isValidCoord(lat: number, lng: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  return true;
}

/** Point → coords; Polygon/LineString → average of positions. */
function coordsFromGeometry(geom: any): { lng: number; lat: number; date: string } | null {
  if (!geom) return null;
  const date = String(geom.date || '');
  const type = String(geom.type || '');
  const c = geom.coordinates;

  if (type === 'Point' && Array.isArray(c) && c.length >= 2) {
    const lng = Number(c[0]);
    const lat = Number(c[1]);
    if (!isValidCoord(lat, lng)) return null;
    return { lng, lat, date };
  }

  // Polygon: [[[lng,lat], ...]] or MultiPoint [[lng,lat], ...]
  const pts: number[][] = [];
  const walk = (node: any) => {
    if (!Array.isArray(node)) return;
    if (typeof node[0] === 'number' && typeof node[1] === 'number') {
      pts.push([Number(node[0]), Number(node[1])]);
      return;
    }
    for (const child of node) walk(child);
  };
  walk(c);
  if (!pts.length) return null;
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const [lng, lat] of pts) {
    if (!isValidCoord(lat, lng)) continue;
    sx += lng;
    sy += lat;
    n += 1;
  }
  if (!n) return null;
  return { lng: sx / n, lat: sy / n, date };
}

export function mapEonetDustEvents(raw: unknown): DustHazeFeature[] {
  const events = Array.isArray((raw as any)?.events)
    ? (raw as any).events
    : Array.isArray(raw)
      ? raw
      : [];

  const out: DustHazeFeature[] = [];
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    const geoms = Array.isArray(e?.geometry) ? e.geometry : [];
    // Prefer latest geometry sample
    let loc: { lng: number; lat: number; date: string } | null = null;
    for (let g = geoms.length - 1; g >= 0; g--) {
      loc = coordsFromGeometry(geoms[g]);
      if (loc) break;
    }
    if (!loc) continue;

    const sources = Array.isArray(e?.sources) ? e.sources : [];
    const src = sources[0] || {};
    const closed = Boolean(e?.closed);

    out.push({
      id: String(e?.id ?? `dust-${i}`),
      title: String(e?.title || 'Dust / Haze'),
      description: String(e?.description || ''),
      status: closed ? 'closed' : 'open',
      closedAt: closed ? String(e.closed) : '',
      date: loc.date,
      sourceId: String(src.id || ''),
      sourceUrl: String(src.url || e?.link || ''),
      category: 'dustHaze',
      lat: loc.lat,
      lng: loc.lng,
    });
  }
  return out;
}

export function styleForDust(status: 'open' | 'closed') {
  if (status === 'open') {
    return { fill: '#c4a574', outline: '#e8d4a8', size: 12 };
  }
  return { fill: '#8a7a5c', outline: '#b0a080', size: 9 };
}
