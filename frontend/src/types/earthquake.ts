export interface EarthquakeFeature {
  id: string;
  mag: number;
  place: string;
  title: string;
  time: number;
  alert: string | null;
  tsunami: number;
  felt: number | null;
  url: string;
  lon: number;
  lat: number;
  depthKm: number;
}

export function formatQuakeTitle(mag: number) {
  const m = Number.isFinite(mag) ? mag.toFixed(1) : '?';
  return `M${m} EARTHQUAKE`;
}

export function formatQuakeTime(ms: number) {
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toUTCString().replace('UTC', 'GMT');
}

export function dashNum(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return '—';
  return String(v);
}
