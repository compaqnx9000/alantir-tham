import type { Area } from '@/types/geo';

/** Normalize GeoJSON ring points to [lng, lat] numbers. */
export function areaRing(area: Area): number[][] {
  const ring = area.geojson?.coordinates?.[0];
  if (!Array.isArray(ring) || !ring.length) return [];
  const out: number[][] = [];
  for (const pt of ring) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const lng = Number(pt[0]);
      const lat = Number(pt[1]);
      if (Number.isFinite(lng) && Number.isFinite(lat)) out.push([lng, lat]);
      continue;
    }
    if (typeof pt === 'string') {
      const parts = pt.trim().split(/\s+/).map(Number);
      if (parts.length >= 2 && parts.every(Number.isFinite)) {
        out.push([parts[0], parts[1]]);
      }
    }
  }
  return out;
}

/** Average of outer ring vertices — good enough for fly-to focus. */
export function areaCentroid(area: Area): { lat: number; lng: number } | null {
  const ring = areaRing(area);
  if (!ring.length) return null;
  let lng = 0;
  let lat = 0;
  for (const [x, y] of ring) {
    lng += x;
    lat += y;
  }
  const n = ring.length;
  return { lng: lng / n, lat: lat / n };
}

/** WGS84 bounds for camera.flyTo rectangle (with padding degrees). */
export function areaBounds(
  area: Area,
  padDeg = 0.6
): { west: number; south: number; east: number; north: number } | null {
  const ring = areaRing(area);
  if (!ring.length) return null;
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  for (const [lng, lat] of ring) {
    west = Math.min(west, lng);
    east = Math.max(east, lng);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  if (![west, east, south, north].every(Number.isFinite)) return null;
  const pad = Math.max(0.15, padDeg);
  return {
    west: Math.max(-180, west - pad),
    south: Math.max(-85, south - pad),
    east: Math.min(180, east + pad),
    north: Math.min(85, north + pad),
  };
}
