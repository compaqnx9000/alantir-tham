export interface LiveAircraftFeature {
  icao24: string;
  callsign: string;
  originCountry: string;
  lat: number;
  lng: number;
  /** Barometric altitude (m), if known. */
  baroAltitudeM: number | null;
  /** Geometric altitude (m), if known. */
  geoAltitudeM: number | null;
  onGround: boolean;
  /** Ground speed (m/s). */
  velocityMs: number | null;
  /** True track clockwise from north (deg). */
  trueTrack: number | null;
  /** Vertical rate (m/s); + climb / − descend. */
  verticalRateMs: number | null;
  squawk: string;
  lastContact: number | null;
  updatedAt: string;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

export function formatAltitudeM(m: number | null) {
  if (m == null || !Number.isFinite(m)) return '—';
  const ft = m * 3.28084;
  return `${m.toFixed(0)} m / ${ft.toFixed(0)} ft`;
}

export function formatVelocityMs(ms: number | null) {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const kn = ms * 1.94384;
  return `${kn.toFixed(0)} kn`;
}

export function formatTrack(deg: number | null) {
  if (deg == null || !Number.isFinite(deg) || deg < 0 || deg >= 360) return '—';
  return `${deg.toFixed(0)}°`;
}

export function formatVerticalRate(ms: number | null) {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const fpm = ms * 196.8504;
  const sign = fpm > 0 ? '+' : '';
  return `${sign}${fpm.toFixed(0)} ft/min`;
}
