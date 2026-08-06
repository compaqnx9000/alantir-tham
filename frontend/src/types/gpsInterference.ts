export type GpsInterferenceLevel = 'medium' | 'high';

export interface GpsInterferenceFeature {
  id: string;
  hex: string;
  level: GpsInterferenceLevel;
  pct: number;
  goodAircraft: number;
  badAircraft: number;
  totalAircraft: number;
  date: string;
  lat: number;
  lng: number;
  /** H3 boundary rings as [lng, lat][] for outline highlight. */
  ring: Array<[number, number]>;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}
