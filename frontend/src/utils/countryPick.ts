/** Point-in-polygon helpers for WGS84 GeoJSON country boundaries. */

export interface CountryFeature {
  type: 'Feature';
  properties: {
    name?: string;
    'ISO3166-1-Alpha-2'?: string;
    'ISO3166-1-Alpha-3'?: string;
    [key: string]: unknown;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export interface CountryHit {
  name: string;
  iso2?: string;
  iso3?: string;
  feature: CountryFeature;
}

function pointInRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 0.0) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygon(lon: number, lat: number, rings: number[][][]): boolean {
  if (!rings.length || !pointInRing(lon, lat, rings[0])) return false;
  for (let h = 1; h < rings.length; h++) {
    if (pointInRing(lon, lat, rings[h])) return false;
  }
  return true;
}

export function bboxOfCoords(coords: number[][][] | number[][][][]): [number, number, number, number] {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;

  const walkRing = (ring: number[][]) => {
    for (const c of ring) {
      if (c[0] < minLon) minLon = c[0];
      if (c[0] > maxLon) maxLon = c[0];
      if (c[1] < minLat) minLat = c[1];
      if (c[1] > maxLat) maxLat = c[1];
    }
  };

  // Detect Polygon vs MultiPolygon by nesting depth of first element
  const first = coords[0] as unknown;
  if (Array.isArray(first) && Array.isArray(first[0]) && typeof first[0][0] === 'number') {
    for (const ring of coords as number[][][]) walkRing(ring);
  } else {
    for (const poly of coords as number[][][][]) {
      for (const ring of poly) walkRing(ring);
    }
  }
  return [minLon, minLat, maxLon, maxLat];
}

export function findCountryAt(lon: number, lat: number, features: CountryFeature[]): CountryHit | null {
  for (const feature of features) {
    const g = feature.geometry;
    if (!g || !g.coordinates) continue;

    const [minLon, minLat, maxLon, maxLat] = bboxOfCoords(g.coordinates);
    // Skip bbox for antimeridian-wrapping countries (rough heuristic)
    if (maxLon - minLon < 180) {
      if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) continue;
    }

    let hit = false;
    if (g.type === 'Polygon') {
      hit = pointInPolygon(lon, lat, g.coordinates as number[][][]);
    } else if (g.type === 'MultiPolygon') {
      hit = (g.coordinates as number[][][][]).some((poly) => pointInPolygon(lon, lat, poly));
    }
    if (hit) {
      return {
        name: String(feature.properties?.name || 'Unknown'),
        iso2: feature.properties?.['ISO3166-1-Alpha-2'] || undefined,
        iso3: feature.properties?.['ISO3166-1-Alpha-3'] || undefined,
        feature,
      };
    }
  }
  return null;
}

/** Bounding box of a country feature: [minLon, minLat, maxLon, maxLat]. */
export function countryBbox(feature: CountryFeature): [number, number, number, number] | null {
  const g = feature?.geometry;
  if (!g?.coordinates) return null;
  const box = bboxOfCoords(g.coordinates);
  if (![box[0], box[1], box[2], box[3]].every(Number.isFinite)) return null;
  return box;
}
