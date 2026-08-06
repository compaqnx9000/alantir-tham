export type VolcanoAlertLevel = 'Green' | 'Orange' | 'Red' | string;

export interface VolcanoFeature {
  id: string;
  eventid: number | null;
  name: string;
  description: string;
  alertlevel: VolcanoAlertLevel;
  alertscore: number | null;
  country: string;
  iso3: string;
  glide: string;
  source: string;
  fromdate: string;
  todate: string;
  severitytext: string;
  reportUrl: string;
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}

export function formatVolcanoDate(raw?: string | null) {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString();
}
