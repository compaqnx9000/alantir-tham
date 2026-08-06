export interface CelestrakSatelliteFeature {
  id: string;
  name: string;
  noradId: number | null;
  objectId: string;
  /** CelesTrak SATCAT OWNER code (e.g. US, PRC, ESA). */
  owner: string;
  inclination: number | null;
  meanMotion: number | null;
  eccentricity: number | null;
  /** Right ascension of ascending node (deg). */
  raan: number | null;
  /** Argument of perigee (deg). */
  argPerigee: number | null;
  meanAnomaly: number | null;
  /** Orbital period (minutes). */
  periodMin: number | null;
  apogeeKm: number | null;
  perigeeKm: number | null;
  epoch: string;
  lat: number;
  lng: number;
  altKm: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}
